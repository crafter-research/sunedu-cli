export function logo(): string {
	return `
  █████╗██╗ ██╗███╗ ██╗████╗████╗██╗ ██╗
  ██╔══╝██║ ██║████╗██║██╔═╝██╔═██╗██║ ██║
  █████╗██║ ██║██╔████║████╗██║ ██║██║ ██║
  ╚══██║██║ ██║██║╚███║██╔═╝██║ ██║██║ ██║
  █████║╚████╔╝██║ ╚██║████╗████╔╝╚████╔╝
  ╚════╝ ╚═══╝ ╚═╝  ╚═╝╚═══╝╚═══╝  ╚═══╝`;
}

export function tagline(version?: string): string {
	return `${version ? `v${version}  ·  ` : ""}SUNEDU credential verification  ·  agent-first`;
}
