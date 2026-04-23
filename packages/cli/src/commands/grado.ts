import type { Command } from "commander";
import { emitNextSteps } from "../cli/agent/next-steps.ts";
import { AppError } from "../cli/foundation/error-map.ts";
import { verifyGrade } from "../workflows/grado.ts";
import { emitResult } from "./emit-result.ts";
import { commandContext } from "./options.ts";
import { printKV, printRows } from "./render.ts";

export function registerGrado(program: Command): void {
	const grado = program.command("grado").description("Registro Nacional de Grados y Titulos");
	grado
		.command("verify")
		.description("Verify a person in SUNEDU degree and title records")
		.option("--dni <dni>", "DNI, exactly 8 digits")
		.option("--nombres <text>", "Given names for name search")
		.option("--apellidos <text>", "Family names for name search")
		.option("--document-type <type>", "dni, ce, passport, or other", "dni")
		.option("--exact", "Require exact match")
		.option("--limit <n>", "Maximum matches to return", "5")
		.option(
			"--purpose <reason>",
			'Declared purpose for personal data query (Ley 29733). Required for real queries; optional with --dry-run. Options: kyc-onboarding, hr-verification, due-diligence, self-service, or "other: <20+ chars>".',
		)
		.option("--turnstile-token <token>", "Cloudflare Turnstile token from the official portal")
		.action(async function (this: Command) {
			const { flags, opts } = commandContext(this);
			const result = await verifyGrade({
				dni: stringOpt(opts.dni),
				nombres: stringOpt(opts.nombres),
				apellidos: stringOpt(opts.apellidos),
				documentType: documentTypeOpt(opts.documentType),
				exact: Boolean(opts.exact),
				limit: Number(opts.limit ?? 5),
				turnstileToken: stringOpt(opts.turnstileToken),
				purpose: stringOpt(opts.purpose) ?? flags.purpose,
				dryRun: flags.dryRun,
				json: flags.json,
				noInput: flags.noInput,
			});
			emitResult(result, flags, (value) => {
				printKV("SUNEDU grade verification", {
					status: value.status,
					query: value.input.queryKind,
					document: value.input.documentNumberRedacted,
					reason: "reason" in value ? value.reason : null,
					matches: value.matches.length,
				});
				printRows(
					"Matches",
					value.matches.map((item) => ({
						person: item.personName,
						institution: item.institution,
						credential: item.degreeOrTitle,
						registry: item.registryNumber,
					})),
				);
			});
			emitNextSteps(
				[
					{
						command:
							"sunedu-cli constancia request --dni 12345678 --purpose hr-verification --dry-run",
						description: "Preflight a constancia request.",
					},
					{
						command: "sunedu-cli schema grado-verify --json",
						description: "Inspect the input contract.",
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

function documentTypeOpt(value: unknown): "dni" | "ce" | "passport" | "other" | undefined {
	if (value === "dni" || value === "ce" || value === "passport" || value === "other") return value;
	throw new AppError("VALIDATION_ERROR", {
		name: "ValidationError",
		human: "Document type must be one of: dni, ce, passport, other.",
		exitCode: 2,
	});
}
