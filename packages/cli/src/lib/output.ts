import { shouldColor } from "../cli/platform/detect.ts";

function parseHex(hexCode: string): [number, number, number] | null {
	const match = /^#?([0-9a-fA-F]{6})$/.exec(hexCode);
	if (!match?.[1]) return null;
	const raw = match[1];
	return [
		Number.parseInt(raw.slice(0, 2), 16),
		Number.parseInt(raw.slice(2, 4), 16),
		Number.parseInt(raw.slice(4, 6), 16),
	];
}

function lerp(
	a: [number, number, number],
	b: [number, number, number],
	t: number,
): [number, number, number] {
	return [
		Math.round(a[0] + (b[0] - a[0]) * t),
		Math.round(a[1] + (b[1] - a[1]) * t),
		Math.round(a[2] + (b[2] - a[2]) * t),
	];
}

function rgbEscape(r: number, g: number, b: number, s: string): string {
	if (!shouldColor()) return s;
	return `\x1b[38;2;${r};${g};${b}m${s}\x1b[0m`;
}

export function gradientV(from: string, to: string) {
	return (block: string): string => {
		const a = parseHex(from);
		const b = parseHex(to);
		if (!shouldColor() || !a || !b) return block;
		const lines = block.split("\n");
		const n = lines.length;
		return lines
			.map((line, i) => {
				const t = n === 1 ? 0 : i / (n - 1);
				const [r, g, bb] = lerp(a, b, t);
				return rgbEscape(r, g, bb, line);
			})
			.join("\n");
	};
}

export function formatRows(rows: [string, string][]): string {
	const width = rows.reduce((max, [label]) => Math.max(max, label.length), 0);
	return rows.map(([label, value]) => `  ${label.padEnd(width)}  ${value}`).join("\n");
}
