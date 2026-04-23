import pc from "picocolors";
import { detectMode, type EmitOptions, shouldColor } from "./json-mode.ts";

export type NextStep = {
	command: string;
	description: string;
	optional?: boolean;
};

export function emitNextSteps(steps: NextStep[], opts: EmitOptions = {}): void {
	if (steps.length === 0 || opts.quiet) return;
	const mode = detectMode(opts);
	if (mode === "json" || mode === "ndjson") {
		for (const step of steps)
			process.stderr.write(`${JSON.stringify({ type: "next-step", ...step })}\n`);
		return;
	}
	process.stderr.write(`\n${shouldColor() ? pc.bold("Next steps:") : "Next steps:"}\n`);
	for (const step of steps) {
		const marker = step.optional ? "o" : ">";
		const command = shouldColor() ? pc.cyan(step.command) : step.command;
		const description = shouldColor() ? pc.dim(step.description) : step.description;
		process.stderr.write(`  ${marker} ${command}  ${description}\n`);
	}
	process.stderr.write("\n");
}
