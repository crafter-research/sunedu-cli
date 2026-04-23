export type BannerOptions = {
	name: string;
	version?: string;
	description: string;
};

export function bannerText(opts: BannerOptions): string {
	const version = opts.version ? `v${opts.version}` : "dev";
	return `${opts.name} ${version}: ${opts.description}`;
}
