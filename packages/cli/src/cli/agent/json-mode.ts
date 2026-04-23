import pc from "picocolors";
import { detectMode, type EmitOptions, type OutputMode, shouldColor } from "../platform/detect.ts";

export { detectMode, type EmitOptions, type OutputMode as Mode, shouldColor };

export function emit<T>(value: T, opts: EmitOptions = {}, humanRender?: (value: T) => void): void {
	const mode = detectMode(opts);
	if (mode === "json" || mode === "ndjson") {
		if (Array.isArray(value) || mode === "ndjson") {
			const rows = Array.isArray(value) ? value : [value];
			for (const item of rows) process.stdout.write(`${JSON.stringify(item)}\n`);
			return;
		}
		process.stdout.write(`${JSON.stringify(value)}\n`);
		return;
	}
	if (humanRender) {
		humanRender(value);
		return;
	}
	process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

export function note(message: string, opts: EmitOptions = {}): void {
	if (opts.quiet) return;
	const mode = detectMode(opts);
	if (mode === "json" || mode === "ndjson") {
		process.stderr.write(`${JSON.stringify({ type: "note", msg: message })}\n`);
		return;
	}
	process.stderr.write(`${shouldColor() ? pc.dim(message) : message}\n`);
}

export function reportError(error: unknown, opts: EmitOptions = {}): void {
	const payload =
		error && typeof error === "object" && "toJSON" in error && typeof error.toJSON === "function"
			? error.toJSON()
			: {
					ok: false,
					code: "UNKNOWN",
					name: error instanceof Error ? error.name : "UnknownError",
					error: error instanceof Error ? error.message : String(error),
				};
	const mode = detectMode(opts);
	if (mode === "json" || mode === "ndjson") {
		process.stderr.write(`${JSON.stringify({ type: "error", ...payload })}\n`);
		return;
	}
	const msg =
		typeof payload === "object" && payload !== null && "error" in payload
			? String(payload.error)
			: String(error);
	process.stderr.write(`${shouldColor() ? pc.red("Error") : "Error"} ${msg}\n`);
	if (typeof payload === "object" && payload !== null && "hint" in payload && payload.hint) {
		process.stderr.write(
			`${shouldColor() ? pc.dim(String(payload.hint)) : String(payload.hint)}\n`,
		);
	}
}
