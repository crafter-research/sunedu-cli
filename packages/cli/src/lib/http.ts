import { setTimeout as sleep } from "node:timers/promises";
import { AppError, fromHttp } from "../cli/foundation/error-map.ts";
import { CONSTANCIAS_API, USER_AGENT } from "../constants.ts";

export type ApiResponse<T> = {
	data: T;
	response: Response;
	durationMs: number;
	rateLimit: {
		limit: string | null;
		remaining: number | null;
		resetAt: string | null;
	};
};

const errors = {
	RATE_LIMIT: {
		name: "RateLimit",
		human: "SUNEDU rate limit reached.",
		hint: "Wait and retry.",
		exitCode: 4,
	},
	SOURCE_UNAVAILABLE: {
		name: "SourceUnavailable",
		human: "SUNEDU source is unavailable.",
		hint: "Retry later or run status.",
		exitCode: 5,
	},
	UNAUTHORIZED: {
		name: "Unauthorized",
		human: "SUNEDU API rejected the request token.",
		hint: "Refresh the public bearer token and retry.",
		exitCode: 1,
	},
	HTTP_ERROR: { name: "HttpError", human: "SUNEDU returned an HTTP error.", exitCode: 1 },
};

const statusMap: Record<number, string> = {
	401: "UNAUTHORIZED",
	403: "UNAUTHORIZED",
	408: "SOURCE_UNAVAILABLE",
	429: "RATE_LIMIT",
	500: "SOURCE_UNAVAILABLE",
	502: "SOURCE_UNAVAILABLE",
	503: "SOURCE_UNAVAILABLE",
	504: "SOURCE_UNAVAILABLE",
};

export async function suneduFetch<T>(
	url: string,
	init: RequestInit = {},
	retries = 2,
): Promise<ApiResponse<T>> {
	const started = Date.now();
	let lastError: unknown = null;
	for (let attempt = 0; attempt <= retries; attempt++) {
		try {
			if (attempt > 0) await sleep(3000 * 3 ** (attempt - 1));
			const response = await fetch(url, {
				...init,
				headers: {
					"User-Agent": USER_AGENT,
					Accept: "application/json, text/plain, */*",
					...(init.body ? { "Content-Type": "application/json" } : {}),
					...(init.headers ?? {}),
				},
			});
			const body = await response.text();
			if (!response.ok) {
				const error = fromHttp(response.status, body, statusMap, errors);
				if (attempt < retries && [408, 429, 500, 502, 503, 504].includes(response.status)) {
					lastError = error;
					continue;
				}
				throw error;
			}
			const data = body ? (JSON.parse(body) as T) : (null as T);
			return {
				data,
				response,
				durationMs: Date.now() - started,
				rateLimit: {
					limit: response.headers.get("x-rate-limit-limit"),
					remaining: parseOptionalNumber(response.headers.get("x-rate-limit-remaining")),
					resetAt: response.headers.get("x-rate-limit-reset"),
				},
			};
		} catch (error) {
			lastError = error;
			if (error instanceof AppError) throw error;
			if (attempt >= retries) break;
		}
	}
	throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function getPublicBearerToken(
	subject = "sunedu-cli",
): Promise<ApiResponse<{ token: string }>> {
	const response = await suneduFetch<{
		oData: string;
		bSuccess: boolean;
		sMessage: string;
		sErrorCode: string | null;
	}>(
		`${CONSTANCIAS_API}Token/generar-token`,
		{
			method: "POST",
			body: JSON.stringify({ subject }),
		},
		1,
	);
	if (!response.data.bSuccess || !response.data.oData) {
		throw new AppError("TOKEN_FAILED", {
			name: "TokenFailed",
			human: response.data.sMessage || "SUNEDU token generation failed.",
			exitCode: 1,
		});
	}
	return { ...response, data: { token: response.data.oData } };
}

function parseOptionalNumber(value: string | null): number | null {
	if (!value) return null;
	const n = Number(value);
	return Number.isFinite(n) ? n : null;
}
