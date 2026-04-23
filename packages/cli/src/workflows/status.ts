import { existsSync } from "node:fs";
import { CONSTANCIAS_API, ENLINEA_API, LANDING_URL, VERSION } from "../constants.ts";
import { auditPath } from "../lib/audit.ts";
import { getPublicBearerToken, suneduFetch } from "../lib/http.ts";
import { durationSince, nowIso, rateLimit, requestId } from "../utils/result.ts";

export type StatusResult = {
	ok: boolean;
	status: "ok" | "degraded";
	version: string;
	runtime: {
		bun: string | null;
		platform: NodeJS.Platform;
	};
	paths: {
		audit: string;
		auditWritable: boolean;
	};
	portal: {
		url: string;
		reachable: boolean;
		auth: "public-no-auth";
		apiSurface: "undocumented-json";
	};
	apis: {
		constanciasToken: "ok" | "failed";
		carneProcesses: "ok" | "failed";
	};
	operations: Record<string, "verified" | "token-required" | "preflight-only">;
	meta: {
		requestId: string;
		fetchedAt: string;
		durationMs: number;
		rateLimit: ReturnType<typeof rateLimit>;
	};
};

export async function getStatus(): Promise<StatusResult> {
	const started = Date.now();
	const audit = auditPath();
	let tokenStatus: "ok" | "failed" = "failed";
	let processesStatus: "ok" | "failed" = "failed";
	let remaining: number | null = null;
	let resetAt: string | null = null;
	let limit: string | null = null;
	try {
		const token = await getPublicBearerToken("sunedu-cli-status");
		tokenStatus = "ok";
		remaining = token.rateLimit.remaining;
		resetAt = token.rateLimit.resetAt;
		limit = token.rateLimit.limit;
	} catch {
		tokenStatus = "failed";
	}
	try {
		await suneduFetch(`${ENLINEA_API}Carnet/Procesos`, {}, 1);
		processesStatus = "ok";
	} catch {
		processesStatus = "failed";
	}
	const ok = tokenStatus === "ok" && processesStatus === "ok";
	return {
		ok,
		status: ok ? "ok" : "degraded",
		version: VERSION,
		runtime: {
			bun: typeof Bun === "undefined" ? null : Bun.version,
			platform: process.platform,
		},
		paths: {
			audit,
			auditWritable: existsSync(audit) || existsSync(audit.slice(0, audit.lastIndexOf("/"))),
		},
		portal: {
			url: LANDING_URL,
			reachable: ok,
			auth: "public-no-auth",
			apiSurface: "undocumented-json",
		},
		apis: {
			constanciasToken: tokenStatus,
			carneProcesses: processesStatus,
		},
		operations: {
			gradoVerify: "token-required",
			constanciaVerify: "verified",
			constanciaRequest: "preflight-only",
			carneStatus: "token-required",
			carneProcesses: "verified",
			consultaTypes: "verified",
		},
		meta: {
			requestId: requestId(),
			fetchedAt: nowIso(),
			durationMs: durationSince(started),
			rateLimit: rateLimit(remaining, resetAt, limit),
		},
	};
}

export const statusEndpoints = {
	constanciasToken: `${CONSTANCIAS_API}Token/generar-token`,
	carneProcesses: `${ENLINEA_API}Carnet/Procesos`,
};
