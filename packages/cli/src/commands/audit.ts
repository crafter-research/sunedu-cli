import type { Command } from "commander";
import { emit } from "../cli/agent/json-mode.ts";
import { emitNextSteps } from "../cli/agent/next-steps.ts";
import { readAudit } from "../lib/audit.ts";
import { commandContext } from "./options.ts";
import { printRows } from "./render.ts";

export function registerAudit(program: Command): void {
	const audit = program.command("audit").description("Read local audit history");
	audit
		.command("tail")
		.description("Print recent local audit entries")
		.option("--limit <n>", "Number of audit lines", "20")
		.action(function (this: Command) {
			const { flags, opts } = commandContext(this);
			const limit = Math.max(1, Math.min(Number(opts.limit ?? 20), 200));
			const rows = readAudit(limit);
			emit(rows, flags, (value) => {
				printRows(
					"SUNEDU audit tail",
					value.map((item) => ({
						ts: item.ts,
						cmd: item.cmd,
						result: item.result,
						purpose: item.purpose ?? "",
					})),
				);
			});
			emitNextSteps(
				[
					{
						command: "sunedu-cli schema audit-entry --json",
						description: "Inspect the audit JSONL shape.",
						optional: true,
					},
				],
				flags,
			);
		});
}
