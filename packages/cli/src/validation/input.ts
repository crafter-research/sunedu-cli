import { cancel, isCancel, select, text } from "@clack/prompts";
import { AppError } from "../cli/foundation/error-map.ts";

const PURPOSE_OPTIONS = [
	"kyc-onboarding",
	"hr-verification",
	"due-diligence",
	"self-service",
] as const;

export type PurposeStatus = "provided" | "prompted" | "not-provided-dry-run-only";

export type PurposeResolution = {
	purpose: string | null;
	purposeStatus: PurposeStatus;
};

export function requirePurpose(purpose: string | undefined): string {
	const value = normalizeText(purpose ?? "");
	if (!value) {
		throw new AppError("MISSING_PURPOSE", {
			name: "MissingPurpose",
			human:
				"Missing purpose. Provide --purpose before querying DNI-linked or name-linked education records.",
			exitCode: 3,
		});
	}
	if (value.length > 120) return value.slice(0, 120);
	return value;
}

export async function resolvePersonalDataPurpose(options: {
	purpose: string | undefined;
	dryRun?: boolean;
	json?: boolean;
	noInput?: boolean;
}): Promise<PurposeResolution> {
	const value = normalizeText(options.purpose ?? "");
	if (value) return { purpose: validatePurposeValue(value), purposeStatus: "provided" };
	if (options.dryRun) return { purpose: null, purposeStatus: "not-provided-dry-run-only" };
	if (!options.json && !options.noInput && process.stdin.isTTY) {
		const picked = await select({
			message: "Declared purpose (Ley 29733)",
			options: [
				{
					value: "kyc-onboarding",
					label: "kyc-onboarding",
					hint: "validating identity for a new client",
				},
				{
					value: "hr-verification",
					label: "hr-verification",
					hint: "verifying credentials for hiring",
				},
				{
					value: "due-diligence",
					label: "due-diligence",
					hint: "legal or audit due diligence",
				},
				{
					value: "self-service",
					label: "self-service",
					hint: "user querying their own record",
				},
				{
					value: "other",
					label: "other",
					hint: "custom text (20+ chars justification)",
				},
			],
		});
		if (isCancel(picked)) {
			cancel("Cancelled.");
			throw new AppError("CANCELLED", {
				name: "Cancelled",
				human: "Cancelled.",
				exitCode: 130,
			});
		}
		if (picked === "other") {
			const custom = await text({
				message: "Custom purpose justification",
				placeholder: "20+ chars",
				validate: (input) => {
					const normalized = normalizeText(input ?? "");
					if (normalized.length < 20) return "Use at least 20 characters.";
					return undefined;
				},
			});
			if (isCancel(custom)) {
				cancel("Cancelled.");
				throw new AppError("CANCELLED", {
					name: "Cancelled",
					human: "Cancelled.",
					exitCode: 130,
				});
			}
			return {
				purpose: validatePurposeValue(`other: ${custom}`),
				purposeStatus: "prompted",
			};
		}
		return { purpose: picked, purposeStatus: "prompted" };
	}
	throw missingPurposeError();
}

function validatePurposeValue(purpose: string): string {
	const value = normalizeText(purpose);
	if (value.toLowerCase().startsWith("other:")) {
		const justification = normalizeText(value.slice("other:".length));
		if (justification.length < 20) {
			throw new AppError("VALIDATION_ERROR", {
				name: "ValidationError",
				human: 'Purpose "other" requires a 20+ character justification.',
				exitCode: 2,
			});
		}
		return value.length > 120 ? value.slice(0, 120) : value;
	}
	if (PURPOSE_OPTIONS.includes(value as (typeof PURPOSE_OPTIONS)[number])) return value;
	if (value.length > 120) return value.slice(0, 120);
	return value;
}

function missingPurposeError(): AppError {
	return new AppError("MISSING_PURPOSE", {
		name: "MissingPurpose",
		human: "Missing --purpose.",
		hint: [
			"  SUNEDU queries linked to DNI or personal names require a declared purpose",
			"  under Ley 29733 (Peruvian personal data protection law).",
			"",
			"  Common purposes:",
			"    --purpose kyc-onboarding",
			"    --purpose hr-verification",
			"    --purpose due-diligence",
			"    --purpose self-service",
			'    --purpose "other: <20+ chars justification>"',
			"",
			"  Preview the request without fetching data: add --dry-run.",
		].join("\n"),
		exitCode: 3,
	});
}

export function validateDni(value: string | undefined, label = "DNI"): string {
	const dni = String(value ?? "").trim();
	if (!/^\d{8}$/.test(dni)) {
		throw new AppError("VALIDATION_ERROR", {
			name: "ValidationError",
			human: `${label} must contain exactly 8 digits.`,
			exitCode: 2,
		});
	}
	return dni;
}

export function validateOptionalCode(value: string | undefined, label: string): string | null {
	const code = normalizeText(value ?? "");
	if (!code) return null;
	if (code.length > 128 || hasUnsafeChars(code, "<>")) {
		throw new AppError("VALIDATION_ERROR", {
			name: "ValidationError",
			human: `${label} has an invalid shape.`,
			exitCode: 2,
		});
	}
	return code;
}

export function validateName(value: string | undefined, label: string): string {
	const text = normalizeText(value ?? "");
	if (!text || text.length > 100 || hasUnsafeChars(text, "<>/@:")) {
		throw new AppError("VALIDATION_ERROR", {
			name: "ValidationError",
			human: `${label} must be a human name, max 100 characters.`,
			exitCode: 2,
		});
	}
	return text.toUpperCase();
}

export function validateSuneduUrl(value: string | undefined): URL | null {
	if (!value) return null;
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		throw new AppError("VALIDATION_ERROR", {
			name: "ValidationError",
			human: "URL is invalid.",
			exitCode: 2,
		});
	}
	if (!url.hostname.endsWith("sunedu.gob.pe")) {
		throw new AppError("VALIDATION_ERROR", {
			name: "ValidationError",
			human: "Only SUNEDU URLs are accepted.",
			exitCode: 2,
		});
	}
	return url;
}

export function redactDni(dni: string | null): string | null {
	if (!dni) return null;
	return `${dni.slice(0, 4)}****`;
}

export function normalizeText(value: string): string {
	return value.replace(/\s+/g, " ").trim();
}

function hasUnsafeChars(value: string, extra: string): boolean {
	for (const ch of value) {
		const code = ch.charCodeAt(0);
		if (code < 32 || code === 127 || extra.includes(ch)) return true;
	}
	return false;
}

export function pickFields<T extends Record<string, unknown>>(
	value: T,
	csv: string | undefined,
): Partial<T> | T {
	if (!csv) return value;
	const fields = csv
		.split(",")
		.map((field) => field.trim())
		.filter(Boolean);
	if (fields.length === 0) return value;
	const out: Partial<T> = {};
	for (const field of fields) {
		if (field in value) out[field as keyof T] = value[field as keyof T];
	}
	return out;
}
