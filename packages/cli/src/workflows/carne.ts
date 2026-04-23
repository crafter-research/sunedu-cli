import { ENLINEA_API, LANDING_URL, LEGAL_DISCLAIMER } from "../constants.ts";
import { writeAudit } from "../lib/audit.ts";
import { suneduFetch } from "../lib/http.ts";
import { durationSince, nowIso, rateLimit, requestId } from "../utils/result.ts";
import {
	redactDni,
	requirePurpose,
	validateDni,
	validateOptionalCode,
} from "../validation/input.ts";

type CarneOptions = {
	dni?: string;
	code?: string;
	process?: string;
	documentType?: string;
	turnstileToken?: string;
	purpose?: string;
	dryRun?: boolean;
};

type ApiEnvelope = {
	bSuccess?: boolean;
	sMessage?: string;
	oData?: unknown;
};

export async function getCarneStatus(options: CarneOptions) {
	const started = Date.now();
	const dni = options.dni ? validateDni(options.dni) : null;
	const code = validateOptionalCode(options.code, "Code");
	const process = validateOptionalCode(options.process, "Process");
	if (!dni && !code) {
		return baseResult(
			started,
			"needs-recon",
			null,
			code,
			"Provide --dni for the verified portal flow or --code after endpoint recon confirms code lookup.",
			null,
		);
	}
	const purpose = dni ? requirePurpose(options.purpose) : (options.purpose ?? "opaque-code-check");
	if (options.dryRun) {
		const result = baseResult(started, "would-query", dni, code, null, purpose);
		writeAudit({
			ts: nowIso(),
			cmd: "carne status",
			dni_redacted: redactDni(dni),
			purpose,
			result: result.status,
			stored_payload: false,
		});
		return result;
	}
	if (!options.turnstileToken) {
		const result = baseResult(
			started,
			"blocked",
			dni,
			code,
			"SUNEDU requires a Cloudflare Turnstile token for university-card status reads.",
			purpose,
		);
		writeAudit({
			ts: nowIso(),
			cmd: "carne status",
			dni_redacted: redactDni(dni),
			purpose,
			result: result.status,
			stored_payload: false,
		});
		return result;
	}
	const endpoint = `${ENLINEA_API}Carnet/Leer`;
	const response = await suneduFetch<ApiEnvelope>(
		endpoint,
		{
			method: "POST",
			body: JSON.stringify({
				NumeroDocumento: dni ?? "",
				TipoDocumentoIdentidad: options.documentType ?? "1",
				CodigoProductoCarne: process ?? "",
				Token: options.turnstileToken,
			}),
		},
		1,
	);
	const result = {
		ok: Boolean(response.data.bSuccess),
		dryRun: false,
		status: response.data.bSuccess ? "found" : "not_found",
		input: {
			dniRedacted: redactDni(dni),
			code,
			process,
		},
		carne: response.data.oData ?? null,
		message: response.data.sMessage ?? null,
		provenance: {
			source: "sunedu-enlinea",
			sourceUrl: LANDING_URL,
			official: true,
			endpoint,
			endpointStatus: "verified",
			fetchedAt: nowIso(),
		},
		legal: {
			purpose,
			dataMinimized: true,
			storedPayload: false,
			disclaimer: LEGAL_DISCLAIMER,
		},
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
		cmd: "carne status",
		dni_redacted: redactDni(dni),
		purpose,
		result: result.status,
		stored_payload: false,
	});
	return result;
}

function baseResult(
	started: number,
	status: "needs-recon" | "would-query" | "blocked",
	dni: string | null,
	code: string | null,
	reason: string | null,
	purpose: string | null,
) {
	return {
		ok: status === "would-query",
		dryRun: status === "would-query",
		status,
		input: {
			dniRedacted: redactDni(dni),
			code,
		},
		carne: null,
		reason,
		provenance: {
			source: "sunedu-enlinea",
			sourceUrl: LANDING_URL,
			official: true,
			endpoint: status === "needs-recon" ? null : `${ENLINEA_API}Carnet/Leer`,
			endpointStatus: status === "needs-recon" ? "needs-recon" : "verified",
			fetchedAt: nowIso(),
		},
		legal: purpose
			? {
					purpose,
					dataMinimized: true,
					storedPayload: false,
					disclaimer: LEGAL_DISCLAIMER,
				}
			: null,
		meta: {
			requestId: requestId(),
			durationMs: durationSince(started),
			rateLimit: rateLimit(),
		},
	};
}
