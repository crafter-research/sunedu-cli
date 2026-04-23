import { AppError } from "../cli/foundation/error-map.ts";
import { CONSTANCIAS_API, CONSTANCIAS_WEB_URL, LEGAL_DISCLAIMER } from "../constants.ts";
import { sha256Prefix, writeAudit } from "../lib/audit.ts";
import { getPublicBearerToken, suneduFetch } from "../lib/http.ts";
import { durationSince, nowIso, rateLimit, requestId } from "../utils/result.ts";
import {
	normalizeText,
	redactDni,
	resolvePersonalDataPurpose,
	validateDni,
	validateOptionalCode,
	validateSuneduUrl,
} from "../validation/input.ts";

type VerifyOptions = {
	code?: string;
	qr?: string;
	url?: string;
	dni?: string;
	operation?: string;
	turnstileToken?: string;
	purpose?: string;
	dryRun?: boolean;
	json?: boolean;
	noInput?: boolean;
};

type RequestOptions = {
	dni?: string;
	email?: string;
	recordId?: string;
	purpose?: string;
	dryRun?: boolean;
	submit?: boolean;
	json?: boolean;
	noInput?: boolean;
};

type ApiEnvelope = {
	bSuccess?: boolean;
	sMessage?: string;
	oData?: unknown;
};

export async function verifyConstancia(options: VerifyOptions) {
	const started = Date.now();
	const parsed = parseConstanciaInput(options);
	const purposeResolution = parsed.dni
		? await resolvePersonalDataPurpose({
				purpose: options.purpose,
				dryRun: options.dryRun,
				json: options.json,
				noInput: options.noInput,
			})
		: null;
	const endpoint =
		parsed.mode === "qr"
			? `${CONSTANCIAS_API}Constancia/accion-qrci`
			: parsed.mode === "authenticity"
				? `${CONSTANCIAS_API}Constancia/verificar-autenticidad-constancia-ct`
				: null;
	const base = {
		input: {
			code: parsed.code,
			qrHash: parsed.qrHash,
			url: parsed.url,
			dniRedacted: parsed.dni ? redactDni(parsed.dni) : null,
			operation: parsed.operation,
		},
		...(purposeResolution
			? {
					purposeStatus: purposeResolution.purposeStatus,
					legal: {
						purpose: purposeResolution.purpose,
						purposeStatus: purposeResolution.purposeStatus,
						dataMinimized: true,
						storedPayload: false,
						disclaimer: LEGAL_DISCLAIMER,
					},
				}
			: {}),
		provenance: {
			source: "sunedu-enlinea",
			sourceUrl: CONSTANCIAS_WEB_URL,
			official: true,
			endpoint,
			endpointStatus: endpoint ? "verified" : "needs-recon",
			fetchedAt: nowIso(),
		},
	};
	if (options.dryRun) {
		const result = {
			ok: true,
			dryRun: true,
			status: "would-query",
			...base,
			constancia: null,
			meta: {
				requestId: requestId(),
				durationMs: durationSince(started),
				rateLimit: rateLimit(),
			},
		};
		writeAudit({
			ts: nowIso(),
			cmd: "constancia verify",
			code_hash: sha256Prefix(parsed.code ?? parsed.qrHash ?? parsed.url),
			purpose: purposeResolution?.purpose ?? undefined,
			result: result.status,
			stored_payload: false,
		});
		return result;
	}
	if (parsed.mode === "code") {
		const result = {
			ok: false,
			dryRun: false,
			status: "needs-recon",
			reason:
				"Code-only constancia verification was specified in design, but no live endpoint was confirmed.",
			...base,
			constancia: null,
			meta: {
				requestId: requestId(),
				durationMs: durationSince(started),
				rateLimit: rateLimit(),
			},
		};
		writeAudit({
			ts: nowIso(),
			cmd: "constancia verify",
			code_hash: sha256Prefix(parsed.code),
			purpose: purposeResolution?.purpose ?? undefined,
			result: result.status,
			stored_payload: false,
		});
		return result;
	}
	if (parsed.mode === "authenticity" && !options.turnstileToken) {
		const result = {
			ok: false,
			dryRun: false,
			status: "blocked",
			reason:
				"SUNEDU requires a Cloudflare Turnstile token for DNI and operation-number verification.",
			...base,
			constancia: null,
			meta: {
				requestId: requestId(),
				durationMs: durationSince(started),
				rateLimit: rateLimit(),
			},
		};
		writeAudit({
			ts: nowIso(),
			cmd: "constancia verify",
			code_hash: sha256Prefix(parsed.code ?? parsed.qrHash ?? parsed.url),
			purpose: purposeResolution?.purpose ?? undefined,
			result: result.status,
			stored_payload: false,
		});
		return result;
	}
	const token = await getPublicBearerToken("sunedu-cli-constancia");
	const response =
		parsed.mode === "qr"
			? await suneduFetch<ApiEnvelope>(
					`${CONSTANCIAS_API}Constancia/accion-qrci?qrci=${encodeURIComponent(parsed.qrHash ?? "")}&version=${encodeURIComponent(parsed.version ?? "")}`,
					{ headers: { Authorization: `Bearer ${token.data.token}` } },
					1,
				)
			: await suneduFetch<ApiEnvelope>(
					`${CONSTANCIAS_API}Constancia/verificar-autenticidad-constancia-ct`,
					{
						method: "POST",
						headers: { Authorization: `Bearer ${token.data.token}` },
						body: JSON.stringify({
							Token: options.turnstileToken,
							IpAddress: "",
							NumDocumento: parsed.dni,
							NumOperacion: parsed.operation,
						}),
					},
					1,
				);
	const constancia = mapConstancia(response.data.oData);
	const result = {
		ok: Boolean(response.data.bSuccess && constancia),
		dryRun: false,
		status: response.data.bSuccess && constancia ? "valid" : "not_found",
		...base,
		constancia,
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
		cmd: "constancia verify",
		code_hash: sha256Prefix(parsed.code ?? parsed.qrHash ?? parsed.url),
		purpose: purposeResolution?.purpose ?? undefined,
		result: result.status,
		stored_payload: false,
	});
	return result;
}

export async function preflightConstanciaRequest(options: RequestOptions) {
	const isDryRun = options.dryRun ?? true;
	const { purpose, purposeStatus } = await resolvePersonalDataPurpose({
		purpose: options.purpose,
		dryRun: isDryRun,
		json: options.json,
		noInput: options.noInput,
	});
	const dni = validateDni(options.dni);
	if (options.submit && !isDryRun) {
		throw new AppError("UNSUPPORTED_OPERATION", {
			name: "UnsupportedOperation",
			human: "v0.1.0 only preflights constancia requests. Re-run with --dry-run.",
			exitCode: 6,
		});
	}
	const result = {
		ok: true,
		dryRun: true,
		status: "would-request",
		purposeStatus,
		input: {
			dni,
			dniRedacted: redactDni(dni),
			email: normalizeText(options.email ?? "") || null,
			recordId: normalizeText(options.recordId ?? "") || null,
		},
		flow: {
			portalUrl: "https://constanciasweb.sunedu.gob.pe/#/modulos/constancia-de-inscripcion",
			requiresRegisteredDegree: true,
			requiresEmail: true,
			fee: {
				amount: null,
				currency: null,
				status: "conflicting-sources",
			},
			delivery: "email",
		},
		nextSteps: [
			"Verify degree or title enrollment first.",
			"Confirm current portal requirements and fee status.",
			"Open the official portal for submission until v0.2.0 completes endpoint recon.",
		],
		legal: {
			purpose,
			purposeStatus,
			disclaimer: LEGAL_DISCLAIMER,
		},
		meta: {
			requestId: requestId(),
			fetchedAt: nowIso(),
			rateLimit: rateLimit(),
		},
	};
	writeAudit({
		ts: nowIso(),
		cmd: "constancia request",
		dni_redacted: redactDni(dni),
		purpose: purpose ?? undefined,
		result: result.status,
		stored_payload: false,
	});
	return result;
}

function parseConstanciaInput(options: VerifyOptions) {
	const url = validateSuneduUrl(options.url ?? (looksLikeUrl(options.qr) ? options.qr : undefined));
	const code = validateOptionalCode(options.code, "Code");
	const qr = validateOptionalCode(url ? undefined : options.qr, "QR");
	const dni = options.dni !== undefined ? validateDni(options.dni) : null;
	const operation = validateOptionalCode(options.operation, "Operation");
	if (url) {
		const hash = url.hash;
		const match = hash.match(/constanciaciqr\/([^/?#]+)/i);
		if (match) {
			return {
				mode: "qr" as const,
				code: null,
				qrHash: match[1],
				version: url.searchParams.get("version") ?? "",
				url: url.toString(),
				dni: null,
				operation: null,
			};
		}
		return {
			mode: "qr" as const,
			code: null,
			qrHash: validateOptionalCode(url.toString(), "URL"),
			version: "",
			url: url.toString(),
			dni: null,
			operation: null,
		};
	}
	if (qr) {
		return {
			mode: "qr" as const,
			code: null,
			qrHash: qr,
			version: "",
			url: null,
			dni: null,
			operation: null,
		};
	}
	if (dni && operation) {
		return {
			mode: "authenticity" as const,
			code,
			qrHash: null,
			version: null,
			url: null,
			dni,
			operation,
		};
	}
	if (code) {
		return {
			mode: "code" as const,
			code,
			qrHash: null,
			version: null,
			url: null,
			dni: null,
			operation: null,
		};
	}
	throw new AppError("VALIDATION_ERROR", {
		name: "ValidationError",
		human: "Provide --url or --qr, or provide both --dni and --operation.",
		exitCode: 2,
	});
}

function mapConstancia(value: unknown) {
	if (!value || typeof value !== "object") return null;
	const item = value as Record<string, unknown>;
	const get = (...keys: string[]) => {
		for (const key of keys) {
			const candidate = item[key];
			if (candidate !== undefined && candidate !== null && String(candidate).trim())
				return String(candidate).trim();
		}
		return null;
	};
	return {
		type: "unknown",
		issuedAt: get("FechaEmision", "FECHA_EMISION", "fechaEmision"),
		holderName: get("NombreCompleto", "NOMBRE_COMPLETO", "Titular", "titular"),
		institution: get("Universidad", "UNIVERSIDAD", "Institucion", "INSTITUCION"),
		degreeOrTitle: get("GradoTitulo", "GRADO_TITULO", "Titulo", "TITULO"),
		registryNumber: get("NumeroRegistro", "NUMERO_REGISTRO", "Registro"),
	};
}

function looksLikeUrl(value: string | undefined): boolean {
	return typeof value === "string" && /^https?:\/\//i.test(value);
}
