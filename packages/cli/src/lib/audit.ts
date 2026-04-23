import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ensureHome, getAppPaths } from "../cli/foundation/xdg-paths.ts";

export type AuditEntry = {
	ts: string;
	cmd: string;
	result: string;
	purpose?: string;
	query_kind?: string;
	dni_redacted?: string | null;
	code_hash?: string | null;
	stored_payload: boolean;
};

export function auditPath(): string {
	const paths = getAppPaths("sunedu-cli");
	ensureHome(paths);
	return join(paths.audit, "audit.jsonl");
}

export function writeAudit(entry: AuditEntry): void {
	appendFileSync(auditPath(), `${JSON.stringify(entry)}\n`, { encoding: "utf8" });
}

export function readAudit(limit: number): AuditEntry[] {
	const file = auditPath();
	if (!existsSync(file)) return [];
	const lines = readFileSync(file, "utf8").split("\n").filter(Boolean);
	return lines
		.slice(Math.max(0, lines.length - limit))
		.map((line) => JSON.parse(line) as AuditEntry);
}

export function sha256Prefix(value: string | null): string | null {
	if (!value) return null;
	const hex = createHash("sha256").update(value).digest("hex");
	return `sha256:${hex.slice(0, 16)}`;
}
