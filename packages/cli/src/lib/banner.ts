import { gradientV } from "./output.ts";
import { color } from "./ui/color.ts";
import { logo, tagline } from "./ui/logo.ts";

const BLUE = "#044BB1";
const AQUA = "#2FC7F0";

export function printBanner(version?: string): void {
	if (!process.stdout.isTTY || process.env.NO_COLOR) return;
	process.stdout.write(`${gradientV(BLUE, AQUA)(logo())}\n`);
	process.stdout.write(`\n  ${color.dim(tagline(version))}\n\n`);
}
