import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";
import path from "path";

const {
  AWS_REGION,
  AWS_ACCESS_KEY_ID,
  AWS_SECRET_ACCESS_KEY,
  AWS_S3_BUCKET,
  AWS_S3_PUBLIC_URL,
} = process.env;

export const s3 = new S3Client({
  region: AWS_REGION,
  credentials: {
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY,
  },
});

const EXT_BY_TYPE = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

const FOLDER_BY_KIND = {
  thumbnail: "thumbnails",
  header: "headers",
};

/**
 * Create a short-lived S3 PUT URL.
 * @param {{ fileName: string, contentType: string, kind?: 'thumbnail' | 'header' }} opts
 */
export const createMediaPresign = async ({
  fileName,
  contentType,
  kind = "thumbnail",
}) => {
  const ext =
    EXT_BY_TYPE[contentType] ||
    path.extname(fileName || "").toLowerCase() ||
    ".bin";

  const folder = FOLDER_BY_KIND[kind] || "uploads";
  const key = `${folder}/${randomUUID()}${ext}`;

  const command = new PutObjectCommand({
    Bucket: AWS_S3_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

  const base =
    AWS_S3_PUBLIC_URL?.replace(/\/$/, "") ||
    `https://${AWS_S3_BUCKET}.s3.${AWS_REGION}.amazonaws.com`;

  return {
    key,
    uploadUrl,
    fileUrl: `${base}/${key}`,
  };
};

/** @deprecated Prefer createMediaPresign — kept for existing thumbnail callers. */
export const createThumbnailPresign = async ({ fileName, contentType }) =>
  createMediaPresign({ fileName, contentType, kind: "thumbnail" });
