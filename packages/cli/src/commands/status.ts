import type { Command } from "commander";
import { emitNextSteps } from "../cli/agent/next-steps.ts";
import { getStatus } from "../workflows/status.ts";
import { emitResult } from "./emit-result.ts";
import { commandContext } from "./options.ts";
import { printKV } from "./render.ts";

export function registerStatus(program: Command): void {
	const action = async function (this: Command) {
		const { flags } = commandContext(this);
		const result = await getStatus();
		emitResult(result, flags, (value) => {
			printKV("SUNEDU CLI status", {
				ok: value.ok,
				version: value.version,
				portal: value.portal.reachable ? "reachable" : "degraded",
				constanciasToken: value.apis.constanciasToken,
				carneProcesses: value.apis.carneProcesses,
				audit: value.paths.audit,
			});
		});
		emitNextSteps(
			[
				{
					command: "sunedu-cli carne processes",
					description: "Confirm public university-card process options.",
				},
				{
					command: "sunedu-cli schema grado-verify --json",
					description: "Inspect agent input contract.",
					optional: true,
				},
			],
			flags,
		);
	};
	program.command("status").description("Check SUNEDU connectivity and local paths").action(action);
	program.command("whoami").description("Alias for status").action(action);
}
