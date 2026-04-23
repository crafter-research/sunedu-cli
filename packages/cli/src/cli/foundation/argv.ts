export function parseParams<T extends Record<string, unknown>>(
	params: string | undefined,
): Partial<T> {
	if (!params) return {};
	try {
		const parsed = JSON.parse(params);
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			throw new Error("params must be a JSON object");
		}
		return parsed as Partial<T>;
	} catch (error) {
		throw new Error(error instanceof Error ? error.message : "invalid params JSON");
	}
}

export function mergeParams<T extends Record<string, unknown>>(
	flags: Partial<T>,
	params: string | undefined,
): Partial<T> {
	return { ...flags, ...parseParams<T>(params) };
}
