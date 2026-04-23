# IMPLEMENTATION STATUS

## Commands implemented

- [x] `sunedu-cli status`
- [x] `sunedu-cli whoami`
- [x] `sunedu-cli schema <resource>`
- [x] `sunedu-cli grado verify`
- [x] `sunedu-cli constancia verify`
- [x] `sunedu-cli constancia request`
- [x] `sunedu-cli carne processes`
- [x] `sunedu-cli carne status`
- [x] `sunedu-cli consulta types`
- [x] `sunedu-cli audit tail`

## Commands planned but skipped

- Full `constancia request --submit`: skipped because current fee, delivery, terms, and endpoint semantics need recon.
- Code-only `constancia verify`: implemented as `needs-recon` because no live code-only endpoint was confirmed.
- Bulk verification: skipped by privacy posture and rate-limit policy.
- Denuncias and mesa de partes: skipped because they are legal submission flows outside v0.1.0.

## Dogfood pass or fail

- [x] `--help`: pass.
- [x] `status --json`: pass.
- [x] `schema grado-verify --json`: pass.
- [x] `carne processes --json`: pass.
- [x] `consulta types --json`: pass.
- [x] `grado verify --dry-run --json`: pass.
- [x] `constancia request --dry-run --json`: pass.
- [x] `constancia verify --code TEST-CODE --json`: pass with `needs-recon`.
- [x] `audit tail --output ndjson`: pass.
- [x] `bunx biome check .`: pass.
- [x] `bunx tsc --noEmit`: pass.

## cligentic blocks installed

- [x] detect
- [x] json-mode
- [x] next-steps
- [x] global-flags
- [x] error-map
- [x] argv
- [x] banner
- [x] xdg-paths

## Blockers or open questions for Hunter review

- Turnstile is required for live DNI and name-linked queries. v0.1.0 stops at `blocked` unless the caller supplies a portal-issued token.
- Successful grade and carne response shapes need lawful test data for parser hardening.
- A real constancia QR sample is needed for end-to-end QR validation.
- Current constancia fee status is conflicting across public sources.
- webctl IR is pending.

## Estimated effort remaining to v0.2.0

1 to 2 focused days after Hunter provides lawful test data or approved recon captures:

- parser hardening for successful responses,
- guided Turnstile-token acquisition flow,
- real QR sample support,
- updated legal copy for constancia issuance,
- package release prep.

## Recommendation

Keep iterating before npm publish. The CLI is useful for schemas, status, metadata, dry-run verification, privacy posture, and recon-safe flows. Live HR verification needs current lawful samples before public release.

