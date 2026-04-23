import type { Command } from "commander";
import { emitNextSteps } from "../cli/agent/next-steps.ts";
import { preflightConstanciaRequest, verifyConstancia } from "../workflows/constancia.ts";
import { emitResult } from "./emit-result.ts";
import { commandContext } from "./options.ts";
import { printKV } from "./render.ts";

export function registerConstancia(program: Command): void {
	const constancia = program.command("constancia").description("SUNEDU constancia operations");
	constancia
		.command("verify")
		.description("Verify a SUNEDU constancia from a QR URL, QR value, or operation number")
		.option("--code <code>", "Constancia code if recon confirms code-only lookup")
		.option("--qr <payload>", "QR payload or official QR URL")
		.option("--url <url>", "Official SUNEDU verification URL")
		.option("--dni <dni>", "DNI for operation-number verification")
		.option("--operation <number>", "SUNEDU operation number")
		.option(
			"--purpose <reason>",
			'Declared purpose for personal data query (Ley 29733). Required for real queries; optional with --dry-run. Options: kyc-onboarding, hr-verification, due-diligence, self-service, or "other: <20+ chars>".',
		)
		.option("--turnstile-token <token>", "Cloudflare Turnstile token from the official portal")
		.action(async function (this: Command) {
			const { flags, opts } = commandContext(this);
			const result = await verifyConstancia({
				code: stringOpt(opts.code),
				qr: stringOpt(opts.qr),
				url: stringOpt(opts.url),
				dni: stringOpt(opts.dni),
				operation: stringOpt(opts.operation),
				turnstileToken: stringOpt(opts.turnstileToken),
				purpose: stringOpt(opts.purpose) ?? flags.purpose,
				dryRun: flags.dryRun,
				json: flags.json,
				noInput: flags.noInput,
			});
			emitResult(result, flags, (value) => {
				printKV("SUNEDU constancia verification", {
					status: value.status,
					qr: value.input.qrHash,
					url: value.input.url,
					dni: value.input.dniRedacted,
					reason: "reason" in value ? value.reason : null,
					holder: value.constancia?.holderName,
					institution: value.constancia?.institution,
				});
			});
			emitNextSteps(
				[
					{
						command:
							"sunedu-cli constancia request --dni 12345678 --purpose hr-verification --dry-run",
						description: "Preflight issuance.",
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
	constancia
		.command("request")
		.description("Preflight a constancia de inscripcion request")
		.option("--dni <dni>", "DNI, exactly 8 digits")
		.option("--email <email>", "Recipient email for the official flow")
		.option("--record-id <id>", "Optional record id from grado verify")
		.option(
			"--purpose <reason>",
			'Declared purpose for personal data query (Ley 29733). Required for real queries; optional with --dry-run. Options: kyc-onboarding, hr-verification, due-diligence, self-service, or "other: <20+ chars>".',
		)
		.option("--submit", "Reserved for future submission support")
		.action(async function (this: Command) {
			const { flags, opts } = commandContext(this);
			const result = await preflightConstanciaRequest({
				dni: stringOpt(opts.dni),
				email: stringOpt(opts.email),
				recordId: stringOpt(opts.recordId),
				purpose: stringOpt(opts.purpose) ?? flags.purpose,
				dryRun: flags.dryRun || !opts.submit,
				submit: Boolean(opts.submit),
				json: flags.json,
				noInput: flags.noInput,
			});
			emitResult(result, flags, (value) => {
				printKV("SUNEDU constancia request preflight", {
					status: value.status,
					dni: value.input.dniRedacted,
					email: value.input.email,
					fee: value.flow.fee.status,
					delivery: value.flow.delivery,
				});
			});
			emitNextSteps(
				[
					{
						command: "sunedu-cli grado verify --dni 12345678 --purpose hr-verification --dry-run",
						description: "Validate the credential lookup first.",
					},
					{
						command:
							"open https://constanciasweb.sunedu.gob.pe/#/modulos/constancia-de-inscripcion",
						description: "Use the official portal for submission.",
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
