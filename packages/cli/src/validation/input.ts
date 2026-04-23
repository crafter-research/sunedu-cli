import { AppError } from "../cli/foundation/error-map.ts";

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
