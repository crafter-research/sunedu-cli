# SUNEDU Research Notes

## Scope

v0.1.0 targets HR credential verification:

- Registro Nacional de Grados y Titulos.
- Constancia authenticity verification.
- Constancia request preflight.
- University card process metadata and status preflight.

No mutation or paid flow is submitted in v0.1.0.

## Hosts

- Landing: `https://enlinea.sunedu.gob.pe/constancia`
- Public API: `https://enlineaapi.sunedu.gob.pe/api/`
- Constancias web app: `https://constanciasweb.sunedu.gob.pe/`
- Constancias API: `https://constanciasapi.sunedu.gob.pe/api/`

## Live observations

`https://enlinea.sunedu.gob.pe/constancia` serves an Angular app and includes Cloudflare Turnstile.

The landing JS references:

- `https://enlineaapi.sunedu.gob.pe/api/`
- `https://enlineaapi.sunedu.gob.pe/api/ConsultaWeb/registrar`
- `Carnet/Procesos`
- `Carnet/Leer`
- `ConsultaWeb/ListarTipoConsulta`

The constancias app chunks expose:

- `POST Token/generar-token`
- `GET Constancia/accion-qrci?qrci=<id>&version=<version>`
- `POST Constancia/verificar-autenticidad-constancia-ct`
- `POST Constancia/consultar-constancia`
- `POST Constancia/descargar-constancia-qr`
- `GET Grados/obtener-grado-nac-by-id?idGrado=<id>`
- `POST VerificaGrados/obtener-grados-nac-ext-ct-verifica`
- `POST Grados/obtener-grados-nac-ext-ct-constancia`

## Verified endpoint probes

### Public bearer token

Request:

```http
POST https://constanciasapi.sunedu.gob.pe/api/Token/generar-token
Content-Type: application/json

{"subject":"sunedu-cli"}
```

Response shape:

```json
{"oData":"<jwt>","bSuccess":true,"sMessage":"Token generado correctamente","sErrorCode":null}
```

Observed headers:

```text
x-rate-limit-limit: 1m
x-rate-limit-remaining: 475
x-rate-limit-reset: 2026-04-23T03:03:34.7377088Z
```

### Card processes

Request:

```http
GET https://enlineaapi.sunedu.gob.pe/api/Carnet/Procesos
```

Response:

```json
[{"Value":2,"Text":"2021"},{"Value":3,"Text":"2022"},{"Value":4,"Text":"2023"},{"Value":5,"Text":"2024"},{"Value":6,"Text":"2025"},{"Value":7,"Text":"2026"}]
```

### Consultation types

Request:

```http
GET https://enlineaapi.sunedu.gob.pe/api/ConsultaWeb/ListarTipoConsulta
```

Response shape:

```json
{"bSuccess":true,"sMessage":"7 registro(s) encontrado(s).","oData":[{"ID_TIPO_CONSULTA":1,"DESCRIPCION_TIPO_CONSULTA":"Licenciamiento"}]}
```

## Protected flows

### Grade verification

Endpoint:

```text
POST https://constanciasapi.sunedu.gob.pe/api/VerificaGrados/obtener-grados-nac-ext-ct-verifica
```

Expected body:

```json
{"Token":"<turnstile>","IpAddress":"","NumeroDocumento":"12345678","ApellidosNombres":""}
```

Requires:

- Public bearer token.
- Cloudflare Turnstile token from official page.
- Declared purpose for DNI or name-linked use.

### Constancia authenticity by DNI and operation

Endpoint:

```text
POST https://constanciasapi.sunedu.gob.pe/api/Constancia/verificar-autenticidad-constancia-ct
```

Expected body:

```json
{"Token":"<turnstile>","IpAddress":"","NumDocumento":"12345678","NumOperacion":"<number>"}
```

Requires public bearer token and Turnstile.

### Constancia QR

Endpoint:

```text
GET https://constanciasapi.sunedu.gob.pe/api/Constancia/accion-qrci?qrci=<id>&version=<version>
```

Requires public bearer token. A fake QR id returns upstream auth or not-found behavior, so real QR samples are still needed for parser hardening.

## Legal posture

- Require `--purpose` for DNI and name-linked operations.
- Default to `--no-store`.
- Audit metadata only.
- Redact DNI as `1234****`.
- Hash opaque codes in audit.
- No bulk mode in v0.1.0.
- Stop on Turnstile rather than bypassing it.

## Open recon

- Real sample for `Constancia/accion-qrci`.
- Exact response fields for successful grade verification.
- Exact response fields for successful carne status.
- Current fee and delivery rules for constancia issuance.
- Portal terms review before any submission command.

