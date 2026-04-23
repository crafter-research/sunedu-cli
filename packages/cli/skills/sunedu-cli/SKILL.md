---
name: sunedu-cli
description: Verify SUNEDU credential workflows from an agent-first CLI with JSON schemas, purpose checks, and audit metadata.
---
# sunedu-cli

Use `sunedu-cli` for public SUNEDU credential verification workflows.

## Quick commands

```bash
sunedu-cli status --json
sunedu-cli schema grado-verify --json
sunedu-cli carne processes --json
sunedu-cli consulta types --json
sunedu-cli grado verify --dni 12345678 --purpose hr-verification --dry-run --json
sunedu-cli constancia request --dni 12345678 --purpose candidate-owned-request --dry-run --json
sunedu-cli audit tail --output ndjson
```

## JSON params

```bash
sunedu-cli grado verify --params '{"dni":"12345678","purpose":"hr-verification","dryRun":true}' --json
```

## Output shapes

`status`:

```json
{"ok":true,"status":"ok","version":"0.1.0","portal":{"reachable":true}}
```

`grado verify` dry-run:

```json
{"ok":true,"dryRun":true,"status":"would-query","input":{"queryKind":"dni","documentNumberRedacted":"1234****"}}
```

`carne processes`:

```json
{"ok":true,"status":"found","processes":[{"id":7,"year":"2026"}]}
```

## Safety

Always provide `--purpose` for DNI or name-linked queries. If a command returns `blocked`, SUNEDU requires a Cloudflare Turnstile token from the official portal. Do not bypass Turnstile.

