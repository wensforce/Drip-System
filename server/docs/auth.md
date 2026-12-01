# Auth API

Base URL: `/api/v1/auth`

All responses use JSON. Success payloads include `success: true`; errors include `success: false`.

Tokens:

| Token | Lifetime | Where it lives |
|-------|----------|----------------|
| Access token | `15m` (`JWT_ACCESS_EXPIRES_IN`) | Response body — send as `Authorization: Bearer <accessToken>` |
| Refresh token | `7d` (`JWT_REFRESH_EXPIRES_IN`) | Response body **and** httpOnly cookie `refreshToken` (`path=/api/v1/auth`) |

---

## Overview

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/v1/auth/register` | — | Create account and issue tokens |
| `POST` | `/api/v1/auth/login` | — | Sign in and issue tokens |
| `POST` | `/api/v1/auth/refresh` | Refresh cookie or body | Rotate access + refresh tokens |
| `POST` | `/api/v1/auth/logout` | Refresh cookie or body (optional) | Revoke refresh session |
| `GET` | `/api/v1/auth/me` | Bearer access token | Current authenticated user |

---

## Shared shapes

### User (sanitized)

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "user@example.com",
  "role": "user",
  "createdAt": "2026-11-23T10:00:00.000Z",
  "updatedAt": "2026-11-23T10:00:00.000Z"
}
```

`password` and `refreshTokenHash` are never returned.

### Token payload (`data` on register / login / refresh)

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "role": "user",
    "createdAt": "2026-11-23T10:00:00.000Z",
    "updatedAt": "2026-11-23T10:00:00.000Z"
  }
}
```

### Validation error (`400`)

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "Email must be valid",
      "location": "body"
    }
  ]
}
```

---

## `POST /api/v1/auth/register`

Create a new user and return access + refresh tokens. Also sets the `refreshToken` cookie.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Content-Type` | `application/json` |

**Body**

| Field | Type | Required | Rules |
|-------|------|----------|--------|
| `email` | string | yes | Valid email (normalized) |
| `password` | string | yes | Min 8 chars, at least one letter and one number |

```json
{
  "email": "user@example.com",
  "password": "Password1"
}
```

### Responses

**`201 Created`**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "user@example.com",
      "role": "user",
      "createdAt": "2026-11-23T10:00:00.000Z",
      "updatedAt": "2026-11-23T10:00:00.000Z"
    }
  }
}
```

**`400 Bad Request`** — validation failed (see [Validation error](#validation-error-400))

**`409 Conflict`**

```json
{
  "success": false,
  "message": "Email already registered"
}
```

---

## `POST /api/v1/auth/login`

Authenticate with email/password and issue new tokens. Sets the `refreshToken` cookie.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Content-Type` | `application/json` |

**Body**

| Field | Type | Required | Rules |
|-------|------|----------|--------|
| `email` | string | yes | Valid email |
| `password` | string | yes | Non-empty string |

```json
{
  "email": "user@example.com",
  "password": "Password1"
}
```

### Responses

**`200 OK`**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "user@example.com",
      "role": "user",
      "createdAt": "2026-11-23T10:00:00.000Z",
      "updatedAt": "2026-11-23T10:00:00.000Z"
    }
  }
}
```

**`400 Bad Request`** — validation failed

**`401 Unauthorized`**

```json
{
  "success": false,
  "message": "Invalid credentials"
}
```

---

## `POST /api/v1/auth/refresh`

Rotate both tokens. Requires a valid refresh token from the **cookie** or **body**. On success, the old refresh token is replaced (hashed value updated in DB) and a new cookie is set.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Content-Type` | `application/json` (if sending body) |
| `Cookie` | `refreshToken=<token>` (browser clients) |

**Body** (optional if cookie is present)

| Field | Type | Required | Rules |
|-------|------|----------|--------|
| `refreshToken` | string | yes* | Required when cookie is missing |

```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

\* At least one of cookie or body must provide the refresh token.

### Responses

**`200 OK`**

```json
{
  "success": true,
  "message": "Token refreshed",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "user@example.com",
      "role": "user",
      "createdAt": "2026-11-23T10:00:00.000Z",
      "updatedAt": "2026-11-23T10:05:00.000Z"
    }
  }
}
```

**`400 Bad Request`** — missing / invalid body shape

**`401 Unauthorized`** — possible messages:

| Message | Meaning |
|---------|---------|
| `Refresh token required` | No cookie or body token |
| `Invalid or expired refresh token` | JWT verify failed |
| `Refresh token revoked` | Logged out / no hash stored |
| `Refresh token reuse detected` | Old token used after rotation; session cleared |

```json
{
  "success": false,
  "message": "Invalid or expired refresh token"
}
```

---

## `POST /api/v1/auth/logout`

Revokes the stored refresh token hash and clears the `refreshToken` cookie. Safe to call even if the token is already invalid.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Content-Type` | `application/json` (if sending body) |
| `Cookie` | `refreshToken=<token>` (optional) |

**Body** (optional)

| Field | Type | Required | Rules |
|-------|------|----------|--------|
| `refreshToken` | string | no | If present, must be a non-empty string |

```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

Or empty body when relying on the cookie:

```json
{}
```

### Responses

**`200 OK`**

```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

**`400 Bad Request`** — body `refreshToken` present but invalid type/empty

---

## `GET /api/v1/auth/me`

Returns the currently authenticated user from the access token.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |

No body.

### Responses

**`200 OK`**

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "user@example.com",
    "role": "user",
    "createdAt": "2026-11-23T10:00:00.000Z",
    "updatedAt": "2026-11-23T10:00:00.000Z"
  }
}
```

**`401 Unauthorized`**

```json
{
  "success": false,
  "message": "Access token required"
}
```

or

```json
{
  "success": false,
  "message": "Invalid or expired access token"
}
```

**`404 Not Found`**

```json
{
  "success": false,
  "message": "User not found"
}
```

---

## Typical client flow

1. `POST /register` or `POST /login` → store `accessToken` (memory / secure storage). Cookie holds refresh for browsers; mobile/API clients can keep `refreshToken` from the body.
2. Call protected routes with `Authorization: Bearer <accessToken>`.
3. On `401` from expired access token → `POST /refresh` (cookie and/or body).
4. Replace stored tokens with the new pair.
5. `POST /logout` when signing out.

---

## Cookie details

| Attribute | Value |
|-----------|--------|
| Name | `refreshToken` |
| `httpOnly` | `true` |
| `secure` | `true` in production |
| `sameSite` | `strict` |
| `path` | `/api/v1/auth` |
| `maxAge` | From `JWT_REFRESH_EXPIRES_IN` (default 7 days) |

> Cookie path matches the auth mount (`/api/v1/auth`), so browsers send it on refresh/logout. Clients may still send `refreshToken` in the JSON body as a fallback.
