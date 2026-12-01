# Upload API

Base URL: `/api/v1/uploads`

All responses use JSON. Success payloads include `success: true`; errors include `success: false`.

Used to upload drip **thumbnail** images via an S3 presigned URL. The file is uploaded directly from the client to S3; the API never receives the image bytes.

---

## Overview

| Method | Endpoint | Auth | Roles | Description |
|--------|----------|------|-------|-------------|
| `POST` | `/api/v1/uploads/presign` | Bearer access token | `admin`, `marketing` | Create a short-lived S3 PUT URL and public file URL |

---

## Flow

1. Client calls `POST /presign` with `fileName` + `contentType`.
2. API returns `uploadUrl` (PUT target) and `fileUrl` (public URL after upload).
3. Client `PUT`s the raw image bytes to `uploadUrl` with the same `Content-Type`.
4. Client stores `fileUrl` as the drip `thumbnail` when creating/updating a drip.

Presigned URLs expire in **5 minutes** (`300s`).

---

## Shared shapes

### Presign payload (`data`)

```json
{
  "key": "thumbnails/550e8400-e29b-41d4-a716-446655440000.png",
  "uploadUrl": "https://your-bucket.s3.ap-south-1.amazonaws.com/thumbnails/...?X-Amz-Algorithm=...",
  "fileUrl": "https://your-bucket.s3.ap-south-1.amazonaws.com/thumbnails/550e8400-e29b-41d4-a716-446655440000.png"
}
```

| Field | Description |
|-------|-------------|
| `key` | Object key in the S3 bucket (`thumbnails/<uuid>.<ext>`) |
| `uploadUrl` | Temporary signed URL — `PUT` the file here |
| `fileUrl` | Stable public URL to use as `thumbnail` after a successful PUT |

`fileUrl` uses `AWS_S3_PUBLIC_URL` when set (e.g. CloudFront); otherwise the default S3 object URL.

### Validation error (`400`)

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "contentType",
      "message": "contentType must be one of: image/jpeg, image/png, image/webp, image/gif",
      "location": "body"
    }
  ]
}
```

---

## `POST /api/v1/uploads/presign`

Create a presigned S3 upload URL for a thumbnail image.

### Request

**Headers**

| Header | Value |
|--------|--------|
| `Authorization` | `Bearer <accessToken>` |
| `Content-Type` | `application/json` |

**Body**

| Field | Type | Required | Rules |
|-------|------|----------|--------|
| `fileName` | string | yes | Original file name (used for extension fallback) |
| `contentType` | string | yes | One of: `image/jpeg`, `image/png`, `image/webp`, `image/gif` |

```json
{
  "fileName": "welcome-drip.png",
  "contentType": "image/png"
}
```

### Success (`200`)

```json
{
  "success": true,
  "message": "Presigned URL created",
  "data": {
    "key": "thumbnails/550e8400-e29b-41d4-a716-446655440000.png",
    "uploadUrl": "https://your-bucket.s3.ap-south-1.amazonaws.com/thumbnails/550e8400-e29b-41d4-a716-446655440000.png?X-Amz-Algorithm=AWS4-HMAC-SHA256&...",
    "fileUrl": "https://your-bucket.s3.ap-south-1.amazonaws.com/thumbnails/550e8400-e29b-41d4-a716-446655440000.png"
  }
}
```

### Errors

| Status | When |
|--------|------|
| `400` | Validation failed |
| `401` | Missing / invalid access token |
| `403` | Role is not `admin` or `marketing` |
| `500` | Failed to create upload URL (S3 / config) |

---

## Client: upload file to S3

After receiving the presign response, upload the image bytes directly to S3:

```http
PUT <uploadUrl>
Content-Type: image/png

<raw image bytes>
```

**Important**

- Use the **exact** `contentType` you sent to `/presign` as the `Content-Type` header on the PUT.
- Do **not** send JSON or multipart form data — send the file body only.
- On success, S3 typically returns `200` with an empty body.

### Browser example

```js
const { uploadUrl, fileUrl } = presignResponse.data;

await fetch(uploadUrl, {
  method: "PUT",
  headers: { "Content-Type": file.type }, // e.g. image/png
  body: file, // File / Blob
});

// Use fileUrl as drip thumbnail
await fetch("/api/v1/drips", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    name: "Welcome drip",
    description: "Onboarding sequence",
    thumbnail: fileUrl,
    steps: [/* ... */],
  }),
});
```

---

## Environment

| Variable | Required | Description |
|----------|----------|-------------|
| `AWS_REGION` | yes | e.g. `ap-south-1` |
| `AWS_ACCESS_KEY_ID` | yes | IAM access key with `s3:PutObject` |
| `AWS_SECRET_ACCESS_KEY` | yes | IAM secret key |
| `AWS_S3_BUCKET` | yes | Target bucket name |
| `AWS_S3_PUBLIC_URL` | no | Public base URL (CDN / custom domain). Trailing slash is stripped. |

### Bucket notes

- Objects must be readable at `fileUrl` (public-read ACL/policy, or CloudFront in front of a private bucket).
- Browser uploads need CORS on the bucket allowing `PUT` from your frontend origin, e.g.:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT"],
    "AllowedOrigins": ["http://localhost:3000"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```
