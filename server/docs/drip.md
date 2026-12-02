# Drip API

Base URL: `/api/v1/drips`

All responses use JSON. Success payloads include `success: true`; errors include `success: false`.

---

## Auth

| Mode | How | Used by |
|------|-----|---------|
| Bearer JWT | `Authorization: Bearer <accessToken>` | Admin / Marketing management endpoints |
| API key | `x-api-key: <DRIP_API_KEY>` | External: list approved, preview, send step, next-run |

Roles are case-insensitive (`admin`, `marketing`).

---

## Overview

| Method | Endpoint | Auth | Roles | Description |
|--------|----------|------|-------|-------------|
| `POST` | `/api/v1/drips` | Bearer | Admin, Marketing | Create drip + steps (`PENDING`); requires `productId` |
| `GET` | `/api/v1/drips` | Bearer | Admin, Marketing | List drips with filters |
| `GET` | `/api/v1/drips/approved` | API key | — | List **APPROVED** drips only |
| `GET` | `/api/v1/drips/:id/preview` | API key | — | WhatsApp-style preview (unique templates + schedule) |
| `POST` | `/api/v1/drips/send` | API key | — | Send next WhatsApp template step |
| `POST` | `/api/v1/drips/next-run` | API key | — | Calculate next step run time (no send) |
| `GET` | `/api/v1/drips/:id` | Bearer | Admin, Marketing | Get one drip |
| `PUT` | `/api/v1/drips/:id` | Bearer | Admin, Marketing | Replace drip + steps → back to `PENDING` |
| `DELETE` | `/api/v1/drips/:id` | Bearer | Admin, Marketing | Delete drip (Admin: any; Marketing: own PENDING) |
| `POST` | `/api/v1/drips/:id/approve` | Bearer | Admin | `PENDING` → `APPROVED` |
| `POST` | `/api/v1/drips/:id/reject` | Bearer | Admin | `PENDING` → `REJECTED` |
| `POST` | `/api/v1/drips/:id/disable` | Bearer | Admin | `APPROVED` → `DISABLED` |
| `POST` | `/api/v1/drips/:id/enable` | Bearer | Admin | `DISABLED` → `APPROVED` |

---

## Status lifecycle

```
PENDING ──approve──► APPROVED ──disable──► DISABLED
   │                    ▲                     │
   │                    └──────enable─────────┘
   └──reject──► REJECTED
   └── (create / update always lands on PENDING)
```

| Status | Meaning |
|--------|---------|
| `PENDING` | Draft / awaiting approval |
| `APPROVED` | Live — can be listed externally and sent |
| `DISABLED` | Temporarily off |
| `REJECTED` | Rejected by admin (edit → back to `PENDING`) |

---

## Shared shapes

### Drip step (request / stored)

| Field | Type | Required | Rules |
|-------|------|----------|--------|
| `stepOrder` | integer | yes | `>= 1`, unique within the drip |
| `type` | string | yes | `fixed` or `delayed` (`delayed` only on day 1; from day 2 use `fixed`) |
| `templateName` | string | yes | DoubleTick / WhatsApp template name |
| `delayMinutes` | integer \| null | if `delayed` | `>= 0` |
| `dayNumber` | integer \| null | if `fixed` | `>= 1` |
| `sendTime` | ISO date \| null | no | Wall clock for FIXED steps; must sit inside `DRIP_SEND_WINDOW_*`. Same-day FIXED times must increase with `stepOrder`. |
| `header` | object \| null | no | Only when the WhatsApp header has a real placeholder. TEXT: `{ "type": "TEXT", "placeholder": "…", "askVar"?: "customer.name" }` — requires `placeholder` or `askVar`. Media: `{ "type": "image", "url": "…" }`. Static TEXT headers (no `{{n}}`) → omit `header` |
| `variables` | array \| object \| null | no | Body placeholder **literals** (array preferred). Empty string allowed when the matching `askVars` index is set. |
| `askVars` | array \| null | no | Parallel to `variables`. `null` = use literal; else lead field key: `customer.name` \| `customer.mobile`. Add more keys in `leadAskFields.js`. |
| `buttons` | array \| null | no | CTA / URL buttons |
| `card` | object \| null | no | Card / carousel payload |

### Drip (response)

```json
{
  "id": "e69c03b9-5528-4f9b-afe0-1e7e485d4818",
  "name": "Welcome Drip",
  "description": "Onboarding messages for new leads",
  "thumbnail": "https://cdn.example.com/images/welcome-drip.png",
  "productId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "PENDING",
  "createdById": "e345bd07-0106-4f96-98d3-6b2e21aeb042",
  "approvedById": null,
  "createdAt": "2026-11-23T11:58:51.681Z",
  "updatedAt": "2026-11-23T11:58:51.681Z",
  "product": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Force CRM",
    "description": "CRM product line"
  },
  "steps": [
    {
      "id": "65d7c19c-2075-4107-a950-c5cddb0f66ab",
      "dripId": "e69c03b9-5528-4f9b-afe0-1e7e485d4818",
      "stepOrder": 1,
      "type": "fixed",
      "delayMinutes": null,
      "dayNumber": 1,
      "sendTime": "2026-11-24T10:00:00.000Z",
      "templateName": "welcome_day_1",
      "header": { "type": "TEXT", "placeholder": "", "askVar": "customer.name" },
      "variables": ["message"],
      "askVars": [null],
      "buttons": [{ "type": "quick_reply", "text": "Yes" }],
      "card": null,
      "createdAt": "2026-11-23T11:58:51.681Z",
      "updatedAt": "2026-11-23T11:58:51.681Z"
    }
  ],
  "createdBy": {
    "id": "e345bd07-0106-4f96-98d3-6b2e21aeb042",
    "email": "admin@example.com",
    "role": "admin"
  },
  "approvedBy": null
}
```

### Paginated list (`data`)

```json
{
  "items": [ /* Drip[] */ ],
  "page": 1,
  "pageSize": 20,
  "total": 42,
  "totalPages": 3
}
```

### Validation error (`400`)

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "name",
      "message": "Name is required",
      "location": "body"
    }
  ]
}
```

---

## `POST /api/v1/drips`

Create a drip with nested steps. Status is always set to `PENDING`. `createdById` comes from the authenticated user.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |
| `Content-Type` | `application/json` |

**Body**

| Field | Type | Required | Rules |
|-------|------|----------|--------|
| `name` | string | yes | Max 200 chars |
| `description` | string | yes | — |
| `thumbnail` | string | yes | Image URL (see [Upload API](./upload.md)) |
| `productId` | UUID | yes | Existing product id (see [Products API](./products.md)) |
| `leadStatus` | string | yes | `deck_sent` \| `estimation_approval` |
| `steps` | array | yes | Min 1 step; see step rules above |

```json
{
  "name": "Welcome Drip",
  "description": "Onboarding messages for new leads",
  "thumbnail": "https://cdn.example.com/images/welcome-drip.png",
  "productId": "550e8400-e29b-41d4-a716-446655440000",
  "leadStatus": "deck_sent",
  "steps": [
    {
      "stepOrder": 1,
      "type": "fixed",
      "dayNumber": 1,
      "sendTime": "2026-11-24T10:00:00.000Z",
      "templateName": "drip_text_btn_1_quick_1_body",
      "header": { "type": "TEXT", "placeholder": "name" },
      "variables": ["message"],
      "buttons": [
        { "type": "quick_reply", "text": "Yes" }
      ],
      "card": null
    },
    {
      "stepOrder": 2,
      "type": "delayed",
      "delayMinutes": 1440,
      "templateName": "drip_text_btn_1_quick_1_body",
      "header": { "type": "TEXT", "placeholder": "name" },
      "variables": ["message"]
    }
  ]
}
```

### Success (`201`)

```json
{
  "success": true,
  "message": "Drip created successfully",
  "data": { /* full Drip with steps */ }
}
```

### Errors

| Status | When |
|--------|------|
| `400` | Validation failed |
| `401` | Missing / invalid token |
| `403` | Not Admin or Marketing |
| `500` | Create failed |

---

## `GET /api/v1/drips`

List drips (all statuses) with optional filters. Page size is fixed at **20**.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |

**Query**

| Param | Type | Required | Notes |
|-------|------|----------|--------|
| `status` | string | no | `PENDING` \| `APPROVED` \| `REJECTED` \| `DISABLED` |
| `leadStatus` | string | no | `deck_sent` \| `estimation_approval` |
| `product` | string | no | **Exact** product name (case-insensitive). Returns only drips for that product. Separate from `search`. |
| `search` | string | no | Case-insensitive **contains** match on drip `name` / `description` |
| `tag` | string | no | Same text search as `search` (no separate tag column yet) |
| `page` | integer | no | `>= 1`, default `1` |

Example: `GET /api/v1/drips?product=Force%20CRM&status=APPROVED&leadStatus=deck_sent`

### Success (`200`)

Paginated list shape (see above).

### Errors

| Status | When |
|--------|------|
| `400` | Invalid query |
| `401` | Missing / invalid token |
| `403` | Not Admin or Marketing |

---

## `GET /api/v1/drips/approved`

External list of **APPROVED** drips only. Protected by API key (no JWT).

Use this for the **picker** (name / thumbnail / description). Call [`/:id/preview`](#get-apiv1dripsidpreview) when an agent opens full preview.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `x-api-key` | `DRIP_API_KEY` from env |

**Query**

| Param | Type | Required | Notes |
|-------|------|----------|--------|
| `leadStatus` | string | no | `deck_sent` \| `estimation_approval` |
| `product` | string | no | Exact product name (case-insensitive) |
| `search` | string | no | Name / description contains |
| `tag` | string | no | Same as search fallback |
| `page` | integer | no | `>= 1` |

### Success (`200`)

Same paginated shape; every item has `status: "APPROVED"`.

### Errors

| Status | When |
|--------|------|
| `401` | Missing / invalid / unconfigured API key |

---

## `GET /api/v1/drips/:id/preview`

External **WhatsApp-style preview** for one **APPROVED** drip. API key only.

- Collects step `templateName`s via a **Set** (unique names only), then resolves each once from DoubleTick.
- Merges drip step fills + sample lead (`customer.name` / `customer.mobile`) into render-ready `message` objects.
- Groups steps by campaign day with a human `scheduleLabel`.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `x-api-key` | `DRIP_API_KEY` |

**Params**

| Param | Type | Rules |
|-------|------|--------|
| `id` | UUID | Drip id |

**Query**

| Param | Type | Required | Notes |
|-------|------|----------|--------|
| `language` | string | no | Optional DoubleTick language filter |

### Success (`200`)

```json
{
  "success": true,
  "message": "Drip preview ready",
  "data": {
    "drip": {
      "id": "e69c03b9-5528-4f9b-afe0-1e7e485d4818",
      "name": "Welcome Drip",
      "description": "Onboarding messages for new leads",
      "thumbnail": "https://cdn.example.com/images/welcome-drip.png",
      "leadStatus": "deck_sent",
      "status": "APPROVED",
      "stepCount": 4,
      "dayCount": 2
    },
    "sampleLead": {
      "customer.name": "Amit Sharma",
      "customer.mobile": "+91 98765 43210"
    },
    "templates": {
      "requested": ["drip_welcome_1", "drip_welcome_2"],
      "resolved": 2,
      "missing": []
    },
    "days": [
      {
        "dayNumber": 1,
        "stepCount": 2,
        "steps": [
          {
            "stepOrder": 1,
            "type": "delayed",
            "dayNumber": null,
            "delayMinutes": 60,
            "sendTime": null,
            "scheduleLabel": "1 hour after previous",
            "templateName": "drip_welcome_1",
            "askVars": ["customer.name"],
            "message": {
              "found": true,
              "templateName": "drip_welcome_1",
              "status": "APPROVED",
              "language": "en",
              "qualityScore": null,
              "header": { "type": "text", "text": "Amit Sharma" },
              "bodyText": "Thanks for your interest…",
              "footerText": null,
              "buttons": [{ "type": "quick_reply", "text": "Yes", "url": null }],
              "cards": [],
              "cardEnabled": false
            }
          }
        ]
      }
    ]
  }
}
```

`message.found: false` means DoubleTick did not return that template (also listed in `templates.missing`).

### Errors

| Status | When |
|--------|------|
| `401` | Missing / invalid API key |
| `404` | Drip not found |
| `409` | Drip exists but is not `APPROVED` |
| `422` | Invalid id / query |

---

## `GET /api/v1/drips/:id`

Fetch a single drip by UUID (includes steps + creators).

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |

**Params**

| Param | Type | Rules |
|-------|------|--------|
| `id` | UUID | Required |

### Success (`200`)

```json
{
  "success": true,
  "message": "OK",
  "data": { /* full Drip */ }
}
```

### Errors

| Status | When |
|--------|------|
| `400` | Invalid id |
| `401` / `403` | Auth / role |
| `404` | Not found |

---

## `PUT /api/v1/drips/:id`

Replace drip fields and **all steps**. Status resets to `PENDING` and `approvedById` is cleared.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |
| `Content-Type` | `application/json` |

**Body** — same as create (`name`, `description`, `thumbnail`, `productId`, `leadStatus`, `steps`).

### Success (`200`)

```json
{
  "success": true,
  "message": "Drip updated successfully",
  "data": { /* drip with status PENDING */ }
}
```

### Errors

| Status | When |
|--------|------|
| `400` | Validation failed |
| `401` / `403` | Auth / role |
| `404` | Not found |

---

## `DELETE /api/v1/drips/:id`

Delete a drip.

| Role | Allowed |
|------|---------|
| Admin | Any drip (any status) |
| Marketing | Own `PENDING` drip only (`createdById` = self) |

### Success (`204`)

Empty body.

### Errors

| Status | When |
|--------|------|
| `400` | Marketing deleting a non-`PENDING` drip |
| `403` | Marketing deleting someone else’s drip |
| `404` | Not found |

---

## `POST /api/v1/drips/:id/approve`

Admin only. `PENDING` → `APPROVED`. Sets `approvedById` to the current user.

### Success (`200`)

```json
{
  "success": true,
  "message": "Drip approved successfully",
  "data": { /* drip with status APPROVED */ }
}
```

### Errors

| Status | When |
|--------|------|
| `400` | Not `PENDING` |
| `403` | Not Admin |
| `404` | Not found |

---

## `POST /api/v1/drips/:id/reject`

Admin only. `PENDING` → `REJECTED`. Clears `approvedById`.

### Success (`200`)

```json
{
  "success": true,
  "message": "Drip rejected successfully",
  "data": { /* drip with status REJECTED */ }
}
```

### Errors

| Status | When |
|--------|------|
| `400` | Not `PENDING` |
| `403` | Not Admin |
| `404` | Not found |

---

## `POST /api/v1/drips/:id/disable`

Admin only. `APPROVED` → `DISABLED`.

### Errors

| Status | When |
|--------|------|
| `400` | Not `APPROVED` |
| `403` | Not Admin |
| `404` | Not found |

---

## `POST /api/v1/drips/:id/enable`

Admin only. `DISABLED` → `APPROVED`.

### Errors

| Status | When |
|--------|------|
| `400` | Not `DISABLED` |
| `403` | Not Admin |
| `404` | Not found |

---

## Scheduling v2 (sending window + day anchor)

Backend owns all run-time math. Zoho (or any caller) stores and echoes `dayAnchor` / `nextRunAt` / `delayOverrides`.

### Env

| Variable | Default | Meaning |
|----------|---------|---------|
| `DRIP_SEND_WINDOW_START` | `10:00` | Earliest local send time (lead tz) |
| `DRIP_SEND_WINDOW_END` | `21:00` | Latest local send time (inclusive) |
| `DRIP_RETRY_MINUTES` | `15` | Base delay before retry after provider failure |
| `DRIP_MIN_LEAD_MINUTES` | `2` | Never schedule earlier than `now +` this |

### Sending window

Allowed when `START <= localTime <= END` in the **lead's** timezone.

- Before START → same local date at START
- After END → next local date at START

### Day anchor

- `dayAnchor` = local date (`YYYY-MM-DD`) that counts as Day 1. Day N = `dayAnchor + (N − 1)`.
- Effective day of a step: **FIXED** → `dayNumber`; **DELAY** → day of the previous step (step 1 DELAY → day 1).
- Planned date = `dayAnchor + (effectiveDay − 1)`.
- If the final run date (local) is **after** the planned date → `dayAnchor +=` that day difference (later FIXED steps shift with it).
- Caller stores `dayAnchor` and sends it back on every `/next-run` and `/send`.

### Delay overrides

`delayOverrides`: `{ "1": "60", "2": "30" }` — stepOrder → minutes.

DELAY minutes = valid **positive** override for that stepOrder, else `step.delayMinutes`. Invalid values are ignored.

### Create / edit validation (422)

- FIXED `sendTime` wall clock must fall inside the env sending window.
- FIXED steps on the **same** `dayNumber`: `sendTime` must strictly increase with `stepOrder`.

### Adjustments

`adjustments` may include: `PAST_TIME`, `MIN_LEAD`, `SEND_WINDOW`, `DAY_SHIFT` (and `RETRY` on failed sends).

---

## `POST /api/v1/drips/send`

Send the **next** WhatsApp template step for an **APPROVED** drip via DoubleTick (scheduled run).

- `lastStepOrder` = last **completed** step (`0` → send step 1).
- Outside the sending window → **DEFERRED** (nothing sent); same step rescheduled to next window open.
- Already `SENT` for `(leadId, dripId, stepOrder)` → **ALREADY_SENT**; next run recomputed from that log's `sentAt`.
- On success, `DripLog.meta` stores `{ dayAnchor, nextRunLocal, adjustments }`.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `x-api-key` | `DRIP_API_KEY` |
| `Content-Type` | `application/json` |

**Body**

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `dripId` | UUID | one of | Prefer id when available |
| `dripName` | string | one of | Exact drip name |
| `mobile` | string | yes | Phone with country code, 10–20 chars |
| `leadId` | string | yes | Your lead id, max 50 |
| `leadStatus` | string | yes | Lead status at send time |
| `lastStepOrder` | integer | no | Default `0` (≥ 0) |
| `timezone` | string | no | IANA tz, default `UTC` |
| `language` | string | no | Default `en` |
| `dayAnchor` | string \| null | no | `YYYY-MM-DD` from prior response |
| `delayOverrides` | object \| null | no | `{ "1": "60" }` stepOrder → minutes |
| `values` | array \| object | no | Extra placeholders prepended to step variables |
| `customer` | object | no | `{ "name", "mobile" }` for askVars |

```json
{
  "dripId": "e69c03b9-5528-4f9b-afe0-1e7e485d4818",
  "mobile": "+919999999999",
  "leadId": "lead_123",
  "leadStatus": "deck_sent",
  "lastStepOrder": 1,
  "timezone": "Asia/Kolkata",
  "language": "en",
  "dayAnchor": "2026-11-27",
  "delayOverrides": { "1": "60", "2": "60" },
  "customer": { "name": "Syed Khan", "mobile": "+919999999999" }
}
```

### Success (`200`) — SENT

```json
{
  "success": true,
  "message": "Drip step sent successfully",
  "data": {
    "status": "SENT",
    "drip": { "id": "e69c03b9-...", "name": "Welcome Drip", "status": "APPROVED" },
    "currentStep": { "stepOrder": 1, "type": "delayed", "templateName": "welcome_day_1" },
    "sentAt": "2026-11-27T15:29:00.000Z",
    "completed": false,
    "nextStepOrder": 2,
    "nextStepType": "delayed",
    "nextRunAt": "2026-11-28T04:30:00.000Z",
    "nextRunLocal": "2026-11-28 10:00 Asia/Kolkata",
    "dayAnchor": "2026-11-28",
    "adjustments": ["SEND_WINDOW", "DAY_SHIFT"],
    "nextAskVars": ["customer.name"],
    "provider": { "status": "ENQUEUED", "messageId": "uuid", "errorMessage": null },
    "log": {}
  }
}
```

### Success (`200`) — DEFERRED (nothing sent; `nextStepOrder` = same step)

```json
{
  "success": true,
  "message": "Outside sending window, rescheduled",
  "data": {
    "status": "DEFERRED",
    "completed": false,
    "currentStep": null,
    "nextStepOrder": 2,
    "nextStepType": "delayed",
    "nextRunAt": "2026-11-28T04:30:00.000Z",
    "nextRunLocal": "2026-11-28 10:00 Asia/Kolkata",
    "dayAnchor": "2026-11-28",
    "adjustments": ["SEND_WINDOW", "DAY_SHIFT"]
  }
}
```

Completed sequence: `status` `SENT` / `ALREADY_SENT`, `completed: true`, `nextStepOrder` / `nextRunAt` null.

### Errors

| Status | When |
|--------|------|
| `401` | Missing / invalid API key |
| `404` | Drip not found |
| `409` | Drip exists but is not `APPROVED` |
| `422` | Validation failed |
| `502` | Provider failed — body includes `retryAt` / `retryAtLocal` / `dayAnchor` (`retryAt` = window applied to `now + DRIP_RETRY_MINUTES`) |

```json
{
  "success": false,
  "message": "DoubleTick timeout",
  "data": {
    "status": "FAILED",
    "retryAt": "2026-11-27T15:44:00.000Z",
    "retryAtLocal": "2026-11-27 21:14 Asia/Kolkata",
    "dayAnchor": "2026-11-27"
  }
}
```

Caller flow:

1. Lead status change → `POST /next-run` → store `nextRunAt`, `dayAnchor`
2. At `nextRunAt` → `POST /send` with same `dayAnchor` / `delayOverrides` / `lastStepOrder`
3. Persist returned `nextRunAt` + `dayAnchor`; repeat until `completed: true`

---

## `POST /api/v1/drips/next-run`

Calculate when the **next** step should run (no send, no log). Use on **lead status change** / enrollment.

`baseTime` is always **now** (never the previous send time).

### Request

**Headers**

| Header | Value |
|--------|--------|
| `x-api-key` | `DRIP_API_KEY` |
| `Content-Type` | `application/json` |

**Body**

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `dripId` | UUID | yes | |
| `leadId` | string | no | Echoed by caller systems |
| `leadStatus` | string | no | |
| `timezone` | string | no | IANA tz (default `UTC`) |
| `lastStepOrder` | integer | no | Default `0` → schedule step 1 |
| `dayAnchor` | string \| null | no | `YYYY-MM-DD`; null → local date of now |
| `delayOverrides` | object \| null | no | `{ "1": "60" }` |

```json
{
  "dripId": "e69c03b9-5528-4f9b-afe0-1e7e485d4818",
  "leadId": "lead_123",
  "leadStatus": "deck_sent",
  "timezone": "Asia/Kolkata",
  "lastStepOrder": 0,
  "dayAnchor": null,
  "delayOverrides": { "1": "60", "2": "60" }
}
```

### Success (`200`)

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "drip": { "id": "e69c03b9-...", "name": "Welcome Drip", "status": "APPROVED" },
    "completed": false,
    "nextStepOrder": 1,
    "nextStepType": "delayed",
    "nextRunAt": "2026-11-27T15:29:00.000Z",
    "nextRunLocal": "2026-11-27 20:59 Asia/Kolkata",
    "dayAnchor": "2026-11-27",
    "adjustments": [],
    "step": {
      "id": "65d7c19c-...",
      "stepOrder": 1,
      "type": "delayed",
      "dayNumber": null,
      "delayMinutes": 60,
      "sendTime": null,
      "templateName": "welcome_day_1"
    }
  }
}
```

No upcoming step → `completed: true`, `nextStepOrder` / `nextRunAt` null.

### Errors

| Status | When |
|--------|------|
| `401` | Missing / invalid API key |
| `404` | Drip not found |
| `409` | Not `APPROVED` |
| `422` | Validation failed |

---

## Environment

| Variable | Used by |
|----------|---------|
| `DRIP_API_KEY` | `GET /approved`, `POST /send`, `POST /next-run` (`x-api-key`) |
| `DRIP_SEND_WINDOW_START` | Scheduling window start (`HH:MM`, default `10:00`) |
| `DRIP_SEND_WINDOW_END` | Scheduling window end (`HH:MM`, default `21:00`) |
| `DRIP_RETRY_MINUTES` | Provider failure retry base (default `15`) |
| `DRIP_MIN_LEAD_MINUTES` | Min lead before a scheduled run (default `2`) |
| `DOUBLETICK_API_KEY` | WhatsApp send via DoubleTick |
| `DOUBLETICK_FROM` | Optional default sender number |
| `DOUBLETICK_BASE_URL` | Default `https://public.doubletick.io` |

Related: [Upload API](./upload.md) for thumbnail presign, [Auth API](./auth.md) for Bearer tokens.
