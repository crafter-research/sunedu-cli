import type { Command } from "commander";
import { mergeParams } from "../cli/foundation/argv.ts";
import { parseGlobalFlags } from "../cli/foundation/global-flags.ts";

export function commandContext(command: Command) {
	const raw = command.optsWithGlobals();
	const initialFlags = parseGlobalFlags(raw);
	const opts = mergeParams(raw, initialFlags.params);
	const flags = parseGlobalFlags(opts);
	return { flags, opts };
}
