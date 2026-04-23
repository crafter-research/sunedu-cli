import type { Command } from "commander";
import { emitNextSteps } from "../cli/agent/next-steps.ts";
import { getCarneStatus } from "../workflows/carne.ts";
import { getCarneProcesses, getConsultaTypes } from "../workflows/public.ts";
import { emitResult } from "./emit-result.ts";
import { commandContext } from "./options.ts";
import { printKV, printRows } from "./render.ts";

export function registerPublic(program: Command): void {
	const carne = program.command("carne").description("University-card public operations");
	carne
		.command("status")
		.description("Check university card status when a verified token is available")
		.option("--dni <dni>", "DNI, exactly 8 digits")
		.option("--code <code>", "Opaque status code when endpoint recon supports it")
		.option("--process <id>", "SUNEDU card process id")
		.option("--document-type <id>", "SUNEDU document type id", "1")
		.option(
			"--purpose <reason>",
			'Declared purpose for personal data query (Ley 29733). Required for real queries; optional with --dry-run. Options: kyc-onboarding, hr-verification, due-diligence, self-service, or "other: <20+ chars>".',
		)
		.option("--turnstile-token <token>", "Cloudflare Turnstile token from the official portal")
		.action(async function (this: Command) {
			const { flags, opts } = commandContext(this);
			const result = await getCarneStatus({
				dni: stringOpt(opts.dni),
				code: stringOpt(opts.code),
				process: stringOpt(opts.process),
				documentType: stringOpt(opts.documentType),
				turnstileToken: stringOpt(opts.turnstileToken),
				purpose: stringOpt(opts.purpose) ?? flags.purpose,
				dryRun: flags.dryRun,
				json: flags.json,
				noInput: flags.noInput,
			});
			emitResult(result, flags, (value) => {
				printKV("SUNEDU card status", {
					status: value.status,
					dni: value.input.dniRedacted,
					code: value.input.code,
					reason: "reason" in value ? value.reason : null,
				});
			});
			emitNextSteps(
				[
					{
						command: "sunedu-cli carne processes",
						description: "Find the current process id.",
						optional: true,
					},
					{
						command: "sunedu-cli status",
						description: "Check portal reachability.",
						optional: true,
					},
				],
				flags,
			);
		});
	carne
		.command("processes")
		.description("List public SUNEDU card process years")
		.action(async function (this: Command) {
			const { flags } = commandContext(this);
			const result = await getCarneProcesses();
			emitResult(result, flags, (value) => {
				printRows(
					"SUNEDU card processes",
					value.processes.map((item) => ({ id: item.id, year: item.year })),
				);
			});
			emitNextSteps(
				[
					{
						command:
							"sunedu-cli carne status --dni 12345678 --process 7 --purpose hr-verification --dry-run",
						description: "Validate a protected status query.",
					},
				],
				flags,
			);
		});
	const consulta = program.command("consulta").description("Public SUNEDU consultation metadata");
	consulta
		.command("types")
		.description("List public SUNEDU consultation categories")
		.action(async function (this: Command) {
			const { flags } = commandContext(this);
			const result = await getConsultaTypes();
			emitResult(result, flags, (value) => {
				printRows(
					"SUNEDU consultation types",
					value.types.map((item) => ({ id: item.id, description: item.description })),
				);
			});
			emitNextSteps(
				[
					{
						command: "sunedu-cli status",
						description: "Check source reachability.",
						optional: true,
					},
				],
				flags,
			);
		});
}

function stringOpt(value: unknown): string | undefined {
	return typeof value === "string" ? value : undefined;
}
