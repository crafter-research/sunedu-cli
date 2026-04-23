import { ENLINEA_API } from "../constants.ts";
import { suneduFetch } from "../lib/http.ts";
import { durationSince, nowIso, rateLimit, requestId } from "../utils/result.ts";

type SuneduOption = {
	Value?: number;
	Text?: string;
	ID_TIPO_CONSULTA?: number;
	DESCRIPCION_TIPO_CONSULTA?: string;
};

type ApiEnvelope<T> = {
	bSuccess?: boolean;
	sMessage?: string;
	oData?: T;
};

export async function getCarneProcesses() {
	const started = Date.now();
	const response = await suneduFetch<SuneduOption[]>(`${ENLINEA_API}Carnet/Procesos`, {}, 1);
	return {
		ok: true,
		status: "found",
		processes: response.data.map((item) => ({
			id: item.Value ?? null,
			year: item.Text ?? null,
		})),
		provenance: {
			source: "sunedu-enlinea",
			sourceUrl: "https://enlinea.sunedu.gob.pe/constancia",
			official: true,
			endpoint: `${ENLINEA_API}Carnet/Procesos`,
			endpointStatus: "verified",
			fetchedAt: nowIso(),
		},
		meta: {
			requestId: requestId(),
			durationMs: durationSince(started) + response.durationMs,
			rateLimit: rateLimit(
				response.rateLimit.remaining,
				response.rateLimit.resetAt,
				response.rateLimit.limit,
			),
		},
	};
}

export async function getConsultaTypes() {
	const started = Date.now();
	const response = await suneduFetch<ApiEnvelope<SuneduOption[]>>(
		`${ENLINEA_API}ConsultaWeb/ListarTipoConsulta`,
		{},
		1,
	);
	return {
		ok: Boolean(response.data.bSuccess),
		status: response.data.bSuccess ? "found" : "source_error",
		message: response.data.sMessage ?? null,
		types: (response.data.oData ?? []).map((item) => ({
			id: item.ID_TIPO_CONSULTA ?? null,
			description: item.DESCRIPCION_TIPO_CONSULTA ?? null,
		})),
		provenance: {
			source: "sunedu-enlinea",
			sourceUrl: "https://enlinea.sunedu.gob.pe/constancia",
			official: true,
			endpoint: `${ENLINEA_API}ConsultaWeb/ListarTipoConsulta`,
			endpointStatus: "verified",
			fetchedAt: nowIso(),
		},
		meta: {
			requestId: requestId(),
			durationMs: durationSince(started) + response.durationMs,
			rateLimit: rateLimit(
				response.rateLimit.remaining,
				response.rateLimit.resetAt,
				response.rateLimit.limit,
			),
		},
	};
}
