import type { Command } from "commander";
import { gradientV } from "../output.ts";
import { color } from "./color.ts";
import { logo, tagline } from "./logo.ts";

export function renderHeader(version?: string): string {
	const shouldGradient = process.stdout.isTTY && !process.env.NO_COLOR;
	return `${shouldGradient ? gradientV("#00d8ff", "#2f80ed")(logo()) : logo()}\n${tagline(version)}\n`;
}

export function mountHelp(program: Command, version?: string): void {
	program.configureHelp({
		sortSubcommands: true,
		subcommandTerm: (cmd) =>
			cmd.name() + (cmd.aliases().length ? ` (${cmd.aliases().join(", ")})` : ""),
		formatHelp: (cmd, helper) => {
			const name = helper.commandUsage(cmd);
			const desc = cmd.description();
			const lines: string[] = [];
			if (cmd === program) lines.push(renderHeader(version));
			lines.push(color.bold("USAGE"));
			lines.push(`  ${color.accent(name)}`);
			if (desc) {
				lines.push("");
				lines.push(color.bold("DESCRIPTION"));
				lines.push(`  ${desc}`);
			}
			const cmds = helper.visibleCommands(cmd);
			if (cmds.length) {
				const termWidth = cmds.reduce(
					(max, sub) => Math.max(max, helper.subcommandTerm(sub).length),
					0,
				);
				lines.push("");
				lines.push(color.bold("COMMANDS"));
				for (const sub of cmds) {
					const term = helper.subcommandTerm(sub).padEnd(termWidth);
					lines.push(`  ${color.accent(term)}  ${color.muted(sub.description() || "")}`);
				}
			}
			const opts = helper.visibleOptions(cmd);
			if (opts.length) {
				const termWidth = opts.reduce(
					(max, opt) => Math.max(max, helper.optionTerm(opt).length),
					0,
				);
				lines.push("");
				lines.push(color.bold("OPTIONS"));
				for (const opt of opts) {
					const term = helper.optionTerm(opt).padEnd(termWidth);
					lines.push(`  ${color.info(term)}  ${color.muted(helper.optionDescription(opt))}`);
				}
			}
			if (cmd === program) {
				const example = (comment: string, cmdText: string): void => {
					lines.push(`  ${color.muted("#")} ${color.dim(comment)}`);
					lines.push(`  ${color.accent("sunedu-cli")} ${color.info(cmdText)}`);
					lines.push("");
				};
				lines.push("");
				lines.push(color.bold("EXAMPLES"));
				example("Check portal reachability and API token flow", "status --json");
				example(
					"Verify Registro Nacional by DNI with declared purpose",
					"grado verify --dni 12345678 --purpose hr-verification",
				);
				example(
					"Verify a constancia QR URL",
					"constancia verify --url https://constanciasweb.sunedu.gob.pe/#/constanciaciqr/<id>",
				);
				example(
					"Preflight constancia issuance without submitting data",
					"constancia request --dni 12345678 --purpose candidate-owned-credential-request --dry-run",
				);
				example("Inspect agent schema", "schema grado-verify --json");
				lines.push(color.dim("webctl IR: pending"));
			}
			return `${lines.join("\n")}\n`;
		},
	});
}
