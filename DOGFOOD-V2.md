# DOGFOOD-V2 - sunedu-cli

**Date**: 2026-04-23
**Tester**: codex crest-alpha
**DNI tested**: 71239256
**RUC supplied**: 10712392567
**Commands exercised**: 74 measured invocations

## Summary

- Commands working: 10/10 exposed leaf commands
- Partial by design: 4/10 (`grado verify`, `constancia verify`, `constancia request`, `carne status`)
- Fixes applied: 3 commits in this pass
- Blockers documented: 6

The current CLI is SUNEDU-only. The wider Peru matrix from the prompt (`bcrp`, `jne`, `sunarp`, `osce`, `mtc`, `sutran`) is not exposed by this binary, so those commands could not be tested beyond CLI rejection behavior.

## Per-command results

### `sunedu-cli --help`

- Status: works
- Exit/time/shape: 0, 73 ms, 2696 bytes, human help
- Real output (trimmed):
  ```text
  USAGE
    sunedu-cli [options] [command]
  COMMANDS
    audit       Read local audit history
    carne       University-card public operations
    constancia  SUNEDU constancia operations
  ```
- Issues found: root help is good, subcommand help does not include examples.
- Fixes applied: `bff6ea7` aligned root purpose example.

### `sunedu-cli --version`

- Status: works
- Exit/time/shape: 0, 54 ms, one line
- Real output:
  ```text
  0.1.0
  ```

### `sunedu-cli schema <resource>`

- Status: works
- Resources tested: `status`, `grado-verify`, `constancia-verify`, `constancia-request`, `carne-status`, `audit-entry`
- Alias tests: `grado`, `constancia`, `carne` work. `sanciones`, `deuda`, `vehiculo` correctly fail because those schemas are not in this CLI.
- Exit/time/shape: 0, 52 to 55 ms, one JSON object on stdout, next steps on stderr
- Real output (trimmed):
  ```json
  {"$id":"https://crafter.station/schemas/sunedu-cli/grado-verify.json","title":"sunedu-cli grado verify"}
  ```
- Issues found: unsupported schema aliases initially had a less useful hint and non-ASCII arrows.
- Fixes applied: `9c2d587`, `4ac0823`.

### `sunedu-cli status`

- Status: works
- Exit/time/shape: 0, 717 to 1386 ms, JSON in non-TTY or piped mode
- Real output (trimmed):
  ```json
  {"ok":true,"status":"ok","version":"0.1.0","portal":{"reachable":true},"apis":{"constanciasToken":"ok","carneProcesses":"ok"}}
  ```
- Issues found: none. Non-TTY auto JSON is expected and agent-friendly.

### `sunedu-cli whoami`

- Status: works
- Exit/time/shape: 0, 743 ms, same shape as `status`
- Issues found: alias works.

### `sunedu-cli carne processes`

- Status: works
- Exit/time/shape: 0, 473 to 496 ms, table/JSON output
- Real output (trimmed):
  ```json
  {"ok":true,"status":"found","processes":[{"id":2,"year":"2021"},{"id":7,"year":"2026"}]}
  ```
- Issues found: `--output ndjson` emits one wrapper object containing `processes`, not one line per process.
- Fixes applied: none. Documented as output-format recommendation.

### `sunedu-cli consulta types`

- Status: works
- Exit/time/shape: 0, 501 to 526 ms, table/JSON output
- Real output (trimmed):
  ```json
  {"ok":true,"status":"found","message":"7 registro(s) encontrado(s).","types":[{"id":1,"description":"Licenciamiento"},{"id":7,"description":"Otros"}]}
  ```
- Issues found: same NDJSON wrapper behavior as `carne processes`.

### `sunedu-cli grado verify`

- Status: partial
- Tested:
  ```bash
  sunedu-cli grado verify --dni 71239256 --purpose hr-verification --dry-run --json
  sunedu-cli grado verify --dni 71239256 --purpose hr-verification --json
  sunedu-cli grado verify --nombres HUNTER --apellidos RAILLY --purpose hr-verification --dry-run --json
  ```
- Exit/time/shape: 0 for dry-run and blocked domain status, 52 to 57 ms, one JSON object
- Real output (trimmed):
  ```json
  {"ok":true,"dryRun":true,"status":"would-query","purposeStatus":"provided","input":{"documentNumberRedacted":"7123****"}}
  ```
  ```json
  {"ok":false,"dryRun":false,"status":"blocked","reason":"SUNEDU requires a Cloudflare Turnstile token for this DNI or name-linked query."}
  ```
- Issues found: empty `--dni` fell through to a name error, invalid `--document-type` was silently coerced to `dni`, missing lookup keys produced a confusing name validation path.
- Fixes applied: `2e1512e`, `49ff019`.
- Blockers: real lookup requires a Cloudflare Turnstile token from the official SUNEDU portal.

### `sunedu-cli constancia verify`

- Status: partial
- Tested:
  ```bash
  sunedu-cli constancia verify --code TEST-CODE --json
  sunedu-cli constancia verify --dni 71239256 --operation 123456 --purpose hr-verification --dry-run --json
  sunedu-cli constancia verify --qr ABC123 --dry-run --json
  ```
- Exit/time/shape: 0, 52 to 53 ms, one JSON object
- Real output (trimmed):
  ```json
  {"ok":false,"status":"needs-recon","reason":"Code-only constancia verification was specified in design, but no live endpoint was confirmed."}
  ```
- Issues found: code-only verification remains recon-only.
- Fixes applied: `9c2d587` added purpose-aware DNI operation handling.
- Blockers: needs real QR sample and confirmed code-only endpoint.

### `sunedu-cli constancia request`

- Status: partial
- Tested:
  ```bash
  sunedu-cli constancia request --dni 71239256 --email hunter@example.com --purpose hr-verification --dry-run --json
  sunedu-cli constancia request --dni 71239256 --json
  ```
- Exit/time/shape: 0, 53 ms, one JSON object
- Real output (trimmed):
  ```json
  {"ok":true,"dryRun":true,"status":"would-request","purposeStatus":"provided","flow":{"fee":{"status":"conflicting-sources"},"delivery":"email"}}
  ```
- Issues found: preflight only, no submission. Dry-run without purpose now returns `purposeStatus: "not-provided-dry-run-only"`.
- Fixes applied: `9c2d587`.
- Blockers: fee, terms, and submission semantics require current legal and endpoint recon.

### `sunedu-cli carne status`

- Status: partial
- Tested:
  ```bash
  sunedu-cli carne status --dni 71239256 --process 7 --purpose hr-verification --dry-run --json
  sunedu-cli carne status --dni 71239256 --process 7 --purpose hr-verification --json
  sunedu-cli carne status --code ABC123 --dry-run --json
  ```
- Exit/time/shape: 0 for dry-run and blocked domain status, 53 to 55 ms, one JSON object
- Real output (trimmed):
  ```json
  {"ok":true,"dryRun":true,"status":"would-query","purposeStatus":"provided","input":{"dniRedacted":"7123****"}}
  ```
- Issues found: missing lookup keys returned a `needs-recon` result with exit 0 instead of a validation error. Dry-run legal metadata initially dropped `purposeStatus` when purpose was omitted.
- Fixes applied: `46b81f7`, `49ff019`.
- Blockers: real status requires Turnstile.

### `sunedu-cli audit tail`

- Status: works
- Exit/time/shape: 0, 54 to 55 ms, JSON array rows with `--json`, valid NDJSON with `--output ndjson`
- Real output (trimmed):
  ```json
  {"ts":"2026-04-23T03:50:51.161Z","cmd":"carne status","dni_redacted":null,"purpose":"opaque-code-check","result":"would-query","stored_payload":false}
  ```
- Issues found: none.

## Edge cases and error handling

| Case | Result |
|------|--------|
| `--dni ""` | fixed, exit 2, JSON error `DNI must contain exactly 8 digits.` |
| `--dni 123` | exit 2, valid JSON error |
| `--dni abc` | exit 2, valid JSON error |
| `--dni 712392561234` | exit 2, valid JSON error |
| `--document-type marciano` | fixed, exit 2, valid JSON error |
| `schema marciano --json` | exit 2, valid JSON error with canonical resources and aliases |
| `grado verify --json --no-input` | fixed, exit 2, asks for `--dni` or name pair |
| `carne status --json --no-input` | fixed, exit 2, asks for `--dni` or `--code` |
| unsupported groups with `--json` | fixed to one structured JSON error on stderr, exit 2 |

## Output format consistency

- Piped mode auto-emits JSON on stdout.
- Stderr contains notes and next steps. It did not contaminate stdout.
- `audit tail --output ndjson` is valid line-by-line NDJSON.
- `carne processes --output ndjson` and `consulta types --output ndjson` emit one wrapper object, not one row per item. This is valid JSONL for a single result but not ideal for row streaming.
- `--output table` is readable and restrained.

## Unsupported prompt-matrix commands

These are not exposed by `sunedu-cli`:

```bash
sunedu-cli bcrp series PN01288PM --json
sunedu-cli jne candidatos --process 84 --type alcalde --json
sunedu-cli sunarp vehiculo --placa ABC-123 --dry-run --json
sunedu-cli osce sanciones --ruc 10712392567 --json
sunedu-cli mtc license status --dni 71239256 --dry-run --json
```

After fixes, they fail as structured validation errors in JSON mode. They cannot be exercised against those portals from this repo without adding new command groups.

## Fixes applied this session

| Commit | Area | Change |
|--------|------|--------|
| `9c2d587` | cli | Schema aliases, purpose UX, dry-run purpose bypass, interactive purpose path |
| `4ac0823` | schema | Replaced non-ASCII alias hint arrows with ASCII |
| `2e1512e` | validation | Normalized empty DNI, invalid document type, Commander JSON errors, and validation exit codes |
| `46b81f7` | carne | Preserved dry-run legal status when purpose is omitted |
| `49ff019` | validation | Required lookup keys for `grado verify` and `carne status` |

## Blockers for Hunter's review

| Severity | Area | Description | Suggested fix |
|----------|------|-------------|---------------|
| high | SUNEDU protected reads | Real DNI and card reads require Cloudflare Turnstile. CLI correctly stops at `blocked`. | Add a guided browser/token handoff flow that does not bypass Turnstile. |
| high | constancia verify | Code-only constancia lookup is `needs-recon`. | Capture confirmed live endpoint or remove code-only claim from help. |
| high | prompt matrix | BCRP, JNE, SUNARP, OSCE, MTC, SUTRAN commands are not in this CLI. | Decide whether this repo should stay SUNEDU-only or expand scope. |
| medium | constancia request | Fee and submission semantics are unresolved. | Review current portal terms and legal fee copy before adding submit support. |
| medium | output formats | NDJSON wrapper output is not row-streaming for nested arrays. | For result objects with arrays, support `--output ndjson --fields processes` style row emission or a dedicated `--stream-items` flag. |
| low | help | Subcommand help lacks examples. | Add examples to leaf command help, especially protected dry-run and blocked flows. |

## Recommendations

- Ship to npm: needs work.
- Next user-visible improvement: guided Turnstile handoff plus clearer help examples for protected dry-runs.
- First thing a new user would trip on: expecting live `grado verify` to work without a portal-issued Turnstile token.
- Keep the package SUNEDU-only unless the command scope is intentionally expanded. The prompt matrix currently describes a broader Peru CLI than this repository implements.
