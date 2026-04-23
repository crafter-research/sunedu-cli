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

const SCHEMA_ALIASES: Record<string, keyof typeof schemas> = {
	constancia: "constancia-verify",
	grado: "grado-verify",
	carne: "carne-status",
	carné: "carne-status",
	titulo: "grado-verify",
	título: "grado-verify",
	diploma: "grado-verify",
	title: "grado-verify",
};

export function registerSchema(program: Command): void {
	program
		.command("schema")
		.description("Print a JSON schema for an operation")
		.argument("<resource>", `one of: ${Object.keys(schemas).join(", ")}`)
		.action(function (this: Command, resource: string) {
			const { flags } = commandContext(this);
			const resolved = resolveSchemaResource(resource);
			const schema = schemas[resolved];
			if (!schema) {
				throw new AppError("VALIDATION_ERROR", {
					name: "ValidationError",
					human: `Unknown schema resource "${resource}".`,
					hint: [
						`  Canonical: ${Object.keys(schemas).join(", ")}`,
						"  Aliases:   constancia -> constancia-verify, grado -> grado-verify, carne -> carne-status, titulo -> grado-verify",
					].join("\n"),
					exitCode: 2,
				});
			}
			emit(schema, flags, (value) => {
				process.stdout.write(`${color.bold(String(value.title ?? resolved))}\n`);
				process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
			});
			emitNextSteps(
				[
					{
						command: `sunedu-cli schema ${resolved} --json`,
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

function resolveSchemaResource(input: string): keyof typeof schemas {
	const normalized = input.toLowerCase();
	return SCHEMA_ALIASES[normalized] ?? (input as keyof typeof schemas);
}
