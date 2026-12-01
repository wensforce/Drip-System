# Drip Logs API

Base URLs:

- `/api/v1/drip-logs` — all logs + single log by id
- `/api/v1/drips/:id/logs` — logs for one drip

All responses use JSON. Success payloads include `success: true`; errors include `success: false`.

Logs are created when `POST /api/v1/drips/send` runs (see [Drip API](./drip.md)). This API is read-only.

---

## Auth

| Mode | How |
|------|-----|
| Bearer JWT | `Authorization: Bearer <accessToken>` |

Roles: `admin`, `marketing` (case-insensitive).

---

## Overview

| Method | Endpoint | Auth | Roles | Description |
|--------|----------|------|-------|-------------|
| `GET` | `/api/v1/drip-logs` | Bearer | Admin, Marketing | All logs with search & filters |
| `GET` | `/api/v1/drips/:id/logs` | Bearer | Admin, Marketing | Logs for a particular drip |
| `GET` | `/api/v1/drip-logs/:id` | Bearer | Admin, Marketing | Single log by integer id |

Page size is fixed at **20**. Results are ordered by `sentAt` descending (newest first).

---

## Log status

| Status | Meaning |
|--------|---------|
| `PENDING` | Queued / not finalized |
| `SENT` | Sent / enqueued with provider successfully |
| `FAILED` | Send failed |
| `SKIPPED` | Step skipped |

---

## Shared shapes

### Drip log (response item)

```json
{
  "id": 42,
  "leadId": "lead_123",
  "mobile": "+919999999999",
  "dripId": "e69c03b9-5528-4f9b-afe0-1e7e485d4818",
  "stepId": "65d7c19c-2075-4107-a950-c5cddb0f66ab",
  "stepOrder": 1,
  "templateName": "welcome_day_1",
  "timezone": "Asia/Kolkata",
  "status": "SENT",
  "providerMessageId": "uuid-from-doubletick",
  "error": null,
  "nextStepOrder": 2,
  "nextRunAt": "2026-11-24T12:00:00.000Z",
  "sentAt": "2026-11-24T11:00:00.000Z",
  "requestPayload": {
    "to": "+919999999999",
    "templateName": "welcome_day_1",
    "language": "en",
    "variables": ["lead_name", "company_name"]
  },
  "drip": {
    "id": "e69c03b9-5528-4f9b-afe0-1e7e485d4818",
    "name": "Welcome Drip",
    "status": "APPROVED",
    "thumbnail": "https://cdn.example.com/images/welcome-drip.png"
  },
  "step": {
    "id": "65d7c19c-2075-4107-a950-c5cddb0f66ab",
    "stepOrder": 1,
    "type": "fixed",
    "templateName": "welcome_day_1"
  }
}
```

| Field | Type | Notes |
|-------|------|--------|
| `id` | integer | Auto-increment log id |
| `leadId` | string | External lead id |
| `mobile` | string | Recipient phone |
| `dripId` | UUID | Parent drip |
| `stepId` | UUID | Step that was sent |
| `stepOrder` | integer | Step order at send time |
| `templateName` | string | WhatsApp template used |
| `timezone` | string | Timezone stored on send |
| `status` | enum | `PENDING` \| `SENT` \| `FAILED` \| `SKIPPED` |
| `providerMessageId` | string \| null | DoubleTick message id |
| `error` | string \| null | Failure detail |
| `nextStepOrder` | integer \| null | Next step after this send |
| `nextRunAt` | ISO date \| null | When the next step should run |
| `sentAt` | ISO date | When this log was written |
| `requestPayload` | object \| null | Payload sent to DoubleTick |
| `drip` | object | Nested drip summary |
| `step` | object | Nested step summary |

### Paginated list (`data`)

```json
{
  "items": [ /* DripLog[] */ ],
  "page": 1,
  "pageSize": 20,
  "total": 128,
  "totalPages": 7
}
```

### Validation error (`400`)

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "status",
      "message": "status must be one of: PENDING, SENT, FAILED, SKIPPED",
      "location": "query"
    }
  ]
}
```

---

## Query filters

Shared by list-all and drip-level list:

| Param | Type | Required | Notes |
|-------|------|----------|--------|
| `status` | string | no | `PENDING` \| `SENT` \| `FAILED` \| `SKIPPED` |
| `search` | string | no | Matches `leadId`, `mobile`, `templateName`, `providerMessageId`, `error`, drip `name` (case-insensitive) |
| `leadId` | string | no | Exact lead id |
| `mobile` | string | no | Partial match on mobile |
| `templateName` | string | no | Case-insensitive contains |
| `stepOrder` | integer | no | `>= 1` |
| `from` | ISO date | no | `sentAt >= from` |
| `to` | ISO date | no | `sentAt <= to` |
| `page` | integer | no | `>= 1`, default `1` |

List-all only:

| Param | Type | Required | Notes |
|-------|------|----------|--------|
| `dripId` | UUID | no | Restrict to one drip |

---

## `GET /api/v1/drip-logs`

List all drip logs across drips.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |

**Query** — see [Query filters](#query-filters) (includes optional `dripId`).

```http
GET /api/v1/drip-logs?status=SENT&search=9199&from=2026-11-01T00:00:00.000Z&page=1
Authorization: Bearer <accessToken>
```

### Success (`200`)

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "items": [ /* DripLog[] */ ],
    "page": 1,
    "pageSize": 20,
    "total": 128,
    "totalPages": 7
  }
}
```

### Errors

| Status | When |
|--------|------|
| `400` | Invalid query |
| `401` | Missing / invalid token |
| `403` | Not Admin or Marketing |
| `500` | List failed |

---

## `GET /api/v1/drips/:id/logs`

List logs for one drip. Returns `404` if the drip does not exist.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |

**Params**

| Param | Type | Rules |
|-------|------|--------|
| `id` | UUID | Drip id |

**Query** — same filters as list-all, except `dripId` (taken from the path).

```http
GET /api/v1/drips/e69c03b9-5528-4f9b-afe0-1e7e485d4818/logs?status=FAILED&page=1
Authorization: Bearer <accessToken>
```

### Success (`200`)

Same paginated shape as list-all. Every item has this drip’s `dripId`.

### Errors

| Status | When |
|--------|------|
| `400` | Invalid id / query |
| `401` / `403` | Auth / role |
| `404` | Drip not found |
| `500` | List failed |

---

## `GET /api/v1/drip-logs/:id`

Fetch a single log by its integer id.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |

**Params**

| Param | Type | Rules |
|-------|------|--------|
| `id` | integer | Positive integer (`>= 1`) |

```http
GET /api/v1/drip-logs/42
Authorization: Bearer <accessToken>
```

### Success (`200`)

```json
{
  "success": true,
  "message": "OK",
  "data": { /* full DripLog with drip + step */ }
}
```

### Errors

| Status | When |
|--------|------|
| `400` | Invalid id (not a positive integer) |
| `401` / `403` | Auth / role |
| `404` | Log not found |
| `500` | Fetch failed |

---

## Related

- [Drip API](./drip.md) — create / approve drips and `POST /send` (writes these logs)
- [Auth API](./auth.md) — obtain Bearer access tokens
