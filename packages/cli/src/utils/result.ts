import { RATE_LIMIT_POLICY } from "../constants.ts";
import type { RateLimit } from "../types.ts";

export function requestId(): string {
	return `sunedu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
	return new Date().toISOString();
}

export function durationSince(started: number): number {
	return Date.now() - started;
}

export function rateLimit(
	remaining: number | null = null,
	resetAt: string | null = null,
	limit: string | null = null,
): RateLimit {
	return {
		policy: RATE_LIMIT_POLICY,
		remaining,
		resetAt,
		limit,
	};
}

export function asNumber(value: unknown, fallback: number): number {
	const n = Number(value);
	return Number.isFinite(n) ? n : fallback;
}

export function bool(value: unknown): boolean {
	return value === true || value === "true" || value === "1";
}
