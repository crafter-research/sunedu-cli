import { type EmitOptions, emit } from "../cli/agent/json-mode.ts";
import { detectMode } from "../cli/platform/detect.ts";
import { pickFields } from "../validation/input.ts";

export function emitResult<T extends Record<string, unknown>>(
	value: T,
	flags: EmitOptions & { fields?: string },
	human: (value: T) => void,
): void {
	const mode = detectMode(flags);
	const out = mode === "json" || mode === "ndjson" ? pickFields(value, flags.fields) : value;
	emit(out, flags, () => human(value));
}
