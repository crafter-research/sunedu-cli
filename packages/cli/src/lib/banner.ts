import { gradientV } from "./output.ts";
import { color } from "./ui/color.ts";
import { logo, tagline } from "./ui/logo.ts";

export const PRIMARY = "#0056AC";
export const ACCENT = "#00A7B5";

export function printBanner(version?: string): void {
	if (!process.stdout.isTTY) return;
	process.stdout.write(`${gradientV(PRIMARY, ACCENT)(logo())}\n`);
	process.stdout.write(`\n  ${color.dim(tagline(version))}\n\n`);
}
