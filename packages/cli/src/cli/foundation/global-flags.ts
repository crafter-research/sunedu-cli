export type GlobalFlags = {
	json: boolean;
	output: "auto" | "json" | "table" | "ndjson";
	params: string | undefined;
	dryRun: boolean;
	fields: string | undefined;
	purpose: string | undefined;
	store: boolean;
	noStore: boolean;
	noInput: boolean;
	quiet: boolean;
	verbose: boolean;
};

export function parseGlobalFlags(raw: Record<string, unknown> = {}): GlobalFlags {
	const output = normalizeOutput(raw.output);
	return {
		json: Boolean(
			raw.json ?? (output === "json" ? true : undefined) ?? process.env.CLI_JSON === "1",
		),
		output,
		params: typeof raw.params === "string" ? raw.params : undefined,
		dryRun: Boolean(raw.dryRun ?? raw["dry-run"] ?? false),
		fields: typeof raw.fields === "string" ? raw.fields : undefined,
		purpose: typeof raw.purpose === "string" ? raw.purpose : undefined,
		store: Boolean(raw.store ?? false),
		noStore: raw.store ? false : raw.noStore !== false,
		noInput: Boolean(raw.noInput ?? raw["no-input"] ?? process.env.CI === "true"),
		quiet: Boolean(raw.quiet ?? raw.q ?? false),
		verbose: Boolean(raw.verbose ?? raw.v ?? false),
	};
}

export function getGlobalFlagDefs() {
	return [
		{ flag: "--json", description: "Emit JSON output for agents" },
		{ flag: "--output <mode>", description: "Output mode: auto, json, table, ndjson" },
		{ flag: "--params <json>", description: "Canonical JSON input for agents" },
		{ flag: "--dry-run", description: "Validate without calling protected upstream flows" },
		{ flag: "--fields <csv>", description: "Return only selected top-level fields" },
		{
			flag: "--purpose <reason>",
			description:
				'Declared purpose for personal data query (Ley 29733). Required for real queries; optional with --dry-run. Options: kyc-onboarding, hr-verification, due-diligence, self-service, or "other: <20+ chars>".',
		},
		{ flag: "--store", description: "Opt into local payload storage when supported" },
		{ flag: "--no-store", description: "Do not store personal payloads" },
		{ flag: "--no-input", description: "Never prompt, fail fast" },
		{ flag: "-q, --quiet", description: "Suppress non-essential output" },
		{ flag: "-v, --verbose", description: "Verbose logging to stderr" },
	] as const;
}

function normalizeOutput(value: unknown): GlobalFlags["output"] {
	if (value === "json" || value === "table" || value === "ndjson") return value;
	return "auto";
}
