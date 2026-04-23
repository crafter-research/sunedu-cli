import { formatRows } from "../lib/output.ts";
import { color } from "../lib/ui/color.ts";

export function printKV(title: string, rows: Record<string, unknown>): void {
	process.stdout.write(`${color.bold(title)}\n`);
	for (const [key, value] of Object.entries(rows)) {
		process.stdout.write(`  ${color.muted(key.padEnd(18))} ${formatValue(value)}\n`);
	}
}

export function printRows(title: string, rows: Record<string, unknown>[]): void {
	process.stdout.write(`${color.bold(title)}\n`);
	if (rows.length === 0) {
		process.stdout.write(`  ${color.muted("No records")}\n`);
		return;
	}
	const keys = Object.keys(rows[0] ?? {});
	const lines: [string, string][] = rows.map((row) => [
		String(row[keys[0] ?? ""] ?? ""),
		keys
			.slice(1)
			.map((key) => formatValue(row[key]))
			.join("  "),
	]);
	process.stdout.write(`${formatRows(lines)}\n`);
}

export function formatValue(value: unknown): string {
	if (value === null || value === undefined || value === "") return color.muted("-");
	if (typeof value === "boolean") return value ? color.success("yes") : color.warn("no");
	return String(value);
}
