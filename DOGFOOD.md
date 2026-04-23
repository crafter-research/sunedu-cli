# DOGFOOD

## Blocks Used

| Block | Use |
|---|---|
| detect | TTY, JSON, NDJSON, CI, and color detection |
| json-mode | JSON stdout and structured stderr for agents |
| next-steps | Machine-readable next-step hints |
| global-flags | Shared `--json`, `--output`, `--params`, `--fields`, `--purpose`, and storage flags |
| error-map | AppError mapping and exit codes |
| argv | JSON `--params` merge behavior |
| banner | TTY-only CLI banner support |
| xdg-paths | Local audit path resolution |

## What Worked

- Public token generation worked against `constanciasapi.sunedu.gob.pe`.
- Public card process listing returned 2021 through 2026.
- Public consultation type listing returned 7 records.
- JSON mode emitted valid JSON on stdout.
- Next steps emitted structured NDJSON on stderr.
- DNI-linked commands stopped without Turnstile instead of pretending to query.

## Issues Found

- Root help initially exited as an error because Commander help exceptions needed explicit handling.
- Commander action handlers needed `function (this: Command)` to access `optsWithGlobals`.
- `--params` initially did not affect global behavior like `dryRun`. Fixed by parsing flags after params merge.
- Biome 2.4 rejected the older 2.0 `organizeImports` config shape. Updated the config while keeping tabs, double quotes, and 100-column formatting.
- Code-only constancia verification was in the command spec, but no live endpoint was confirmed. It returns `needs-recon`.

## Commands Tested

```bash
bun sunedu-cli --help
```

Result: rendered the SUNEDU banner, USAGE, DESCRIPTION, COMMANDS, OPTIONS, and EXAMPLES.

```bash
bun sunedu-cli status --json
```

Sanitized output:

```json
{"ok":true,"status":"ok","version":"0.1.0","runtime":{"bun":"1.3.11","platform":"darwin"},"portal":{"url":"https://enlinea.sunedu.gob.pe/constancia","reachable":true,"auth":"public-no-auth","apiSurface":"undocumented-json"},"apis":{"constanciasToken":"ok","carneProcesses":"ok"}}
```

```bash
bun sunedu-cli carne processes --json
```

Real output:

```json
{"ok":true,"status":"found","processes":[{"id":2,"year":"2021"},{"id":3,"year":"2022"},{"id":4,"year":"2023"},{"id":5,"year":"2024"},{"id":6,"year":"2025"},{"id":7,"year":"2026"}]}
```

```bash
bun sunedu-cli consulta types --json
```

Real output:

```json
{"ok":true,"status":"found","message":"7 registro(s) encontrado(s).","types":[{"id":1,"description":"Licenciamiento"},{"id":2,"description":"Requisitos reconocimiento de Diplomas del Extranjero"},{"id":3,"description":"Programas y establecimientos autorizados"},{"id":4,"description":"Carné Universitario"},{"id":5,"description":"Inscripción/ Corrección de grados y títulos en el Registro"},{"id":6,"description":"Requisitos de constancias de inscripción y/o constancias de verificación de datos de autoridades"},{"id":7,"description":"Otros"}]}
```

```bash
bun sunedu-cli grado verify --dni 12345678 --purpose hr-verification --dry-run --json
```

Sanitized output:

```json
{"ok":true,"dryRun":true,"status":"would-query","input":{"queryKind":"dni","documentNumberRedacted":"1234****"}}
```

```bash
bun sunedu-cli constancia request --dni 12345678 --purpose candidate-owned-request --dry-run --json
```

Sanitized output:

```json
{"ok":true,"dryRun":true,"status":"would-request","input":{"dniRedacted":"1234****"},"flow":{"fee":{"status":"conflicting-sources"},"delivery":"email"}}
```

```bash
bun sunedu-cli constancia verify --code TEST-CODE --json
```

Output:

```json
{"ok":false,"dryRun":false,"status":"needs-recon","reason":"Code-only constancia verification was specified in design, but no live endpoint was confirmed."}
```

```bash
bun sunedu-cli audit tail --limit 3 --output ndjson
```

Result: returned recent local audit metadata with DNI redacted and code hashed.

## Performance

- `status --json`: about 1.9 seconds, includes token generation and card process probe.
- `carne processes --json`: about 0.9 seconds.
- `consulta types --json`: about 1.5 seconds.
- Dry-run commands: under 10 ms.

## Rate limits observed

`constanciasapi.sunedu.gob.pe` returned:

```text
x-rate-limit-limit: 1m
x-rate-limit-remaining: 479
x-rate-limit-reset: 2026-04-23T03:10:41.8229092Z
```

`enlineaapi.sunedu.gob.pe` public metadata endpoints did not expose matching rate-limit headers during dogfood.

## Next iteration

- Capture a real constancia QR sample and harden the parser.
- Capture successful grade verification response fields with lawful test data.
- Capture successful carne status response fields with lawful test data.
- Review current portal terms and fee text before any constancia submission support.
- Add optional guided browser helper for obtaining Turnstile tokens without bypassing the challenge.

