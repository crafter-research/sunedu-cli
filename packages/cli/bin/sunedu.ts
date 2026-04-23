#!/usr/bin/env bun
import { Command } from "commander";
import { reportError } from "../src/cli/agent/json-mode.ts";
import { mapError } from "../src/cli/foundation/error-map.ts";
import { getGlobalFlagDefs, parseGlobalFlags } from "../src/cli/foundation/global-flags.ts";
import { registerAudit } from "../src/commands/audit.ts";
import { registerConstancia } from "../src/commands/constancia.ts";
import { registerGrado } from "../src/commands/grado.ts";
import { registerPublic } from "../src/commands/public.ts";
import { registerSchema } from "../src/commands/schema.ts";
import { registerStatus } from "../src/commands/status.ts";
import { VERSION } from "../src/constants.ts";
import { mountHelp } from "../src/lib/ui/help.ts";

const program = new Command();

const wantsStructuredOutput = process.argv.includes("--json") || process.argv.includes("--output");

program
	.name("sunedu-cli")
	.description("Agent-first CLI for SUNEDU credential verification")
	.version(VERSION);

for (const item of getGlobalFlagDefs()) program.option(item.flag, item.description);

mountHelp(program, VERSION);
registerStatus(program);
registerSchema(program);
registerGrado(program);
registerConstancia(program);
registerPublic(program);
registerAudit(program);

program.configureOutput({
	writeErr: (text) => {
		if (!wantsStructuredOutput) process.stderr.write(text);
	},
});

program.action(() => {
	program.help();
});

program.exitOverride();

try {
	await program.parseAsync(process.argv);
} catch (error) {
	if (error && typeof error === "object" && "code" in error) {
		const code = String((error as { code?: unknown }).code);
		if (code === "commander.helpDisplayed" || code === "commander.version") process.exit(0);
	}
	const flags = parseGlobalFlags(program.opts());
	const mapped = mapError(error, {});
	reportError(mapped, flags);
	process.exit(mapped.exitCode);
}
