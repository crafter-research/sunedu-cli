import { AppError } from "../cli/foundation/error-map.ts";
import { CONSTANCIAS_API, CONSTANCIAS_WEB_URL, LEGAL_DISCLAIMER } from "../constants.ts";
import { writeAudit } from "../lib/audit.ts";
import { getPublicBearerToken, suneduFetch } from "../lib/http.ts";
import { durationSince, nowIso, rateLimit, requestId } from "../utils/result.ts";
import {
	redactDni,
	resolvePersonalDataPurpose,
	validateDni,
	validateName,
} from "../validation/input.ts";

type GradeOptions = {
	dni?: string;
	nombres?: string;
	apellidos?: string;
	documentType?: "dni" | "ce" | "passport" | "other";
	exact?: boolean;
	limit?: number;
	turnstileToken?: string;
	purpose?: string;
	dryRun?: boolean;
	json?: boolean;
	noInput?: boolean;
};

type SuneduGradeEnvelope = {
	bSuccess?: boolean;
	sMessage?: string;
	oData?: {
		GradosNacionales?: unknown[];
		GradosExtranjeros?: unknown[];
	};
};

export async function verifyGrade(options: GradeOptions) {
	const started = Date.now();
	const queryKind = options.dni !== undefined ? "dni" : "name";
	const dni = options.dni !== undefined ? validateDni(options.dni) : null;
	if (!dni && options.nombres === undefined && options.apellidos === undefined) {
		throw new AppError("VALIDATION_ERROR", {
			name: "ValidationError",
			human: "Provide --dni, or provide both --nombres and --apellidos.",
			exitCode: 2,
		});
	}
	const nombres = dni ? null : validateName(options.nombres, "Nombres");
	const apellidos = dni ? null : validateName(options.apellidos, "Apellidos");
	const { purpose, purposeStatus } = await resolvePersonalDataPurpose({
		purpose: options.purpose,
		dryRun: options.dryRun,
		json: options.json,
		noInput: options.noInput,
	});
	const endpoint = `${CONSTANCIAS_API}VerificaGrados/obtener-grados-nac-ext-ct-verifica`;
	const base = {
		input: {
			queryKind,
			documentType: dni ? (options.documentType ?? "dni") : null,
			documentNumber: dni,
			documentNumberRedacted: redactDni(dni),
			nombres,
			apellidos,
		},
		provenance: {
			source: "sunedu-enlinea",
			sourceUrl: CONSTANCIAS_WEB_URL,
			official: true,
			endpoint,
			endpointStatus: "verified",
			fetchedAt: nowIso(),
			cached: false,
		},
		legal: {
			purpose,
			purposeStatus,
			dataMinimized: true,
			storedPayload: false,
			disclaimer: LEGAL_DISCLAIMER,
		},
	};
	if (options.dryRun) {
		const result = {
			ok: true,
			dryRun: true,
			status: "would-query",
			purposeStatus,
			...base,
			matches: [],
			meta: {
				requestId: requestId(),
				durationMs: durationSince(started),
				rateLimit: rateLimit(),
			},
		};
		writeAudit({
			ts: nowIso(),
			cmd: "grado verify",
			query_kind: queryKind,
			dni_redacted: redactDni(dni),
			purpose: purpose ?? undefined,
			result: result.status,
			stored_payload: false,
		});
		return result;
	}
	if (!options.turnstileToken) {
		const result = {
			ok: false,
			dryRun: false,
			status: "blocked",
			purposeStatus,
			reason: "SUNEDU requires a Cloudflare Turnstile token for this DNI or name-linked query.",
			...base,
			matches: [],
			meta: {
				requestId: requestId(),
				durationMs: durationSince(started),
				rateLimit: rateLimit(),
			},
		};
		writeAudit({
			ts: nowIso(),
			cmd: "grado verify",
			query_kind: queryKind,
			dni_redacted: redactDni(dni),
			purpose: purpose ?? undefined,
			result: result.status,
			stored_payload: false,
		});
		return result;
	}
	const token = await getPublicBearerToken("sunedu-cli-grado");
	const response = await suneduFetch<SuneduGradeEnvelope>(
		endpoint,
		{
			method: "POST",
			headers: { Authorization: `Bearer ${token.data.token}` },
			body: JSON.stringify({
				Token: options.turnstileToken,
				IpAddress: "",
				NumeroDocumento: dni ?? "",
				ApellidosNombres: dni ? "" : `${apellidos} ${nombres}`,
			}),
		},
		1,
	);
	const rows = [
		...(response.data.oData?.GradosNacionales ?? []),
		...(response.data.oData?.GradosExtranjeros ?? []),
	];
	const matches = rows.slice(0, Math.max(1, Math.min(options.limit ?? 5, 10))).map(mapGradeRow);
	const result = {
		ok: Boolean(response.data.bSuccess),
		dryRun: false,
		status: matches.length > 0 ? "found" : "not_found",
		purposeStatus,
		...base,
		matches,
		message: response.data.sMessage ?? null,
		meta: {
			requestId: requestId(),
			durationMs: durationSince(started),
			rateLimit: rateLimit(
				response.rateLimit.remaining,
				response.rateLimit.resetAt,
				response.rateLimit.limit,
			),
		},
	};
	writeAudit({
		ts: nowIso(),
		cmd: "grado verify",
		query_kind: queryKind,
		dni_redacted: redactDni(dni),
		purpose: purpose ?? undefined,
		result: result.status,
		stored_payload: false,
	});
	return result;
}

function mapGradeRow(row: unknown) {
	const item = typeof row === "object" && row ? (row as Record<string, unknown>) : {};
	const get = (...keys: string[]) => {
		for (const key of keys) {
			const value = item[key];
			if (value !== undefined && value !== null && String(value).trim())
				return String(value).trim();
		}
		return null;
	};
	return {
		personName:
			get("APELLIDOS_NOMBRES", "NOMBRES", "apellidosNombres", "titular", "Titular") ??
			"No informado",
		documentType: get("TIPO_DOCUMENTO", "TipoDocumento"),
		documentNumberRedacted: redactDni(get("NUMERO_DOCUMENTO", "NumeroDocumento", "DNI")),
		institution: get("UNIVERSIDAD", "INSTITUCION", "Institucion", "Universidad") ?? "No informado",
		degreeOrTitle: get("TITULO", "GRADO", "GradoTitulo", "DENOMINACION") ?? "No informado",
		academicLevel: get("GRADO_ACADEMICO", "NIVEL_ACADEMICO", "Nivel"),
		diplomaDate: get("FECHA_DIPLOMA", "FechaDiploma"),
		registrationDate: get("FECHA_REGISTRO", "FechaRegistro"),
		registryNumber: get("NUMERO_REGISTRO", "NroRegistro", "Registro"),
		sourceRecordId: get("ID", "Id", "idGrado"),
		confidence: "normalized",
	};
}
