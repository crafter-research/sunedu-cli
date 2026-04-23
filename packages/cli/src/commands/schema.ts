import type { Command } from "commander";
import { emit } from "../cli/agent/json-mode.ts";
import { emitNextSteps } from "../cli/agent/next-steps.ts";
import { AppError } from "../cli/foundation/error-map.ts";
import { color } from "../lib/ui/color.ts";
import auditEntry from "../schemas/audit-entry.json" with { type: "json" };
import carneStatus from "../schemas/carne-status.json" with { type: "json" };
import constanciaRequest from "../schemas/constancia-request.json" with { type: "json" };
import constanciaVerify from "../schemas/constancia-verify.json" with { type: "json" };
import gradoVerify from "../schemas/grado-verify.json" with { type: "json" };
import status from "../schemas/status.json" with { type: "json" };
import { commandContext } from "./options.ts";

const schemas = {
	"audit-entry": auditEntry,
	"carne-status": carneStatus,
	"constancia-request": constanciaRequest,
	"constancia-verify": constanciaVerify,
	"grado-verify": gradoVerify,
	status,
};

export function registerSchema(program: Command): void {
	program
		.command("schema")
		.description("Print a JSON schema for an operation")
		.argument("<resource>", `one of: ${Object.keys(schemas).join(", ")}`)
		.action(function (this: Command, resource: keyof typeof schemas) {
			const { flags } = commandContext(this);
			const schema = schemas[resource];
			if (!schema) {
				throw new AppError("VALIDATION_ERROR", {
					name: "ValidationError",
					human: `Unknown schema resource: ${resource}`,
					hint: `Use one of: ${Object.keys(schemas).join(", ")}`,
					exitCode: 2,
				});
			}
			emit(schema, flags, (value) => {
				process.stdout.write(`${color.bold(String(value.title ?? resource))}\n`);
				process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
			});
			emitNextSteps(
				[
					{
						command: `sunedu-cli schema ${resource} --json`,
						description: "Use stable JSON schema output for agent planning.",
						optional: true,
					},
				],
				flags,
			);
		});
}

export function listSchemas(): string[] {
	return Object.keys(schemas);
}
