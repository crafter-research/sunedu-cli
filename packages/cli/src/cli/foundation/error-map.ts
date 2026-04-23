export type ErrorEntry = {
	name: string;
	human: string;
	hint?: string;
	exitCode?: number;
};

export type ErrorMap = Record<string, ErrorEntry>;

export class AppError extends Error {
	code: string;
	human: string;
	hint?: string;
	exitCode: number;

	constructor(code: string, entry: ErrorEntry, cause?: unknown) {
		super(entry.human);
		this.name = entry.name;
		this.code = code;
		this.human = entry.human;
		this.hint = entry.hint;
		this.exitCode = entry.exitCode ?? 1;
		if (cause) this.cause = cause;
	}

	toJSON() {
		return {
			ok: false,
			code: this.code,
			name: this.name,
			error: this.human,
			hint: this.hint,
		};
	}
}

export function mapError(err: unknown, errors: ErrorMap): AppError {
	if (err instanceof AppError) return err;
	const code = extractCode(err);
	if (code && errors[code]) return new AppError(code, errors[code], err);
	if (code?.startsWith("commander.")) {
		const message = err instanceof Error ? err.message : String(err);
		return new AppError(
			"VALIDATION_ERROR",
			{ name: "ValidationError", human: message, exitCode: 2 },
			err,
		);
	}
	const message = err instanceof Error ? err.message : String(err);
	return new AppError("UNKNOWN", { name: "UnknownError", human: message, exitCode: 1 }, err);
}

export function fromHttp(
	status: number,
	body: string,
	statusMap: Record<number, string>,
	errors: ErrorMap,
): AppError {
	const mapped = statusMap[status];
	if (mapped && errors[mapped]) return new AppError(mapped, errors[mapped]);
	let parsed: unknown = null;
	try {
		parsed = JSON.parse(body);
	} catch {
		parsed = null;
	}
	const code = extractCode(parsed);
	if (code && errors[code]) return new AppError(code, errors[code]);
	return new AppError("HTTP_ERROR", {
		name: "HttpError",
		human: `HTTP ${status}`,
		hint: body.slice(0, 160) || undefined,
		exitCode: status === 429 ? 4 : 1,
	});
}

function extractCode(err: unknown): string | null {
	if (!err || typeof err !== "object") return null;
	const obj = err as Record<string, unknown>;
	const candidate = obj.code ?? obj.status ?? obj.statusCode ?? obj.sErrorCode;
	if (candidate === undefined || candidate === null) return null;
	return String(candidate);
}
