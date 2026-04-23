export type RateLimit = {
	policy: string;
	remaining: number | null;
	resetAt: string | null;
	limit?: string | null;
};

export type Provenance = {
	source: "sunedu-enlinea";
	sourceUrl: string;
	official: true;
	endpoint: string | null;
	endpointStatus: "verified" | "needs-recon";
	fetchedAt: string;
	cached?: boolean;
};

export type Legal = {
	purpose: string;
	dataMinimized?: boolean;
	storedPayload?: boolean;
	disclaimer: string;
};

export type CommandMeta = {
	requestId: string;
	durationMs: number;
	rateLimit: RateLimit;
};

export type CommandResult = Record<string, unknown> & {
	ok: boolean;
	status: string;
};
