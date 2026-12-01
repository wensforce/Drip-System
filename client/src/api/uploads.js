import api from './client'

const IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

const VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
])

export const isAllowedThumbnailType = (contentType) =>
  IMAGE_TYPES.has(contentType)

export const isAllowedHeaderImageType = (contentType) =>
  IMAGE_TYPES.has(contentType)

export const isAllowedHeaderVideoType = (contentType) =>
  VIDEO_TYPES.has(contentType)

/** POST /uploads/presign */
export const presignUpload = async ({
  fileName,
  contentType,
  kind = 'thumbnail',
}) => {
  const { data } = await api.post('/uploads/presign', {
    fileName,
    contentType,
    kind,
  })
  return data?.data
}

/**
 * Presign + PUT file bytes to S3.
 * @returns {Promise<string>} public fileUrl
 */
export const uploadMediaFile = async (
  file,
  { kind = 'thumbnail', accept } = {},
) => {
  if (!file) {
    throw new Error('No file selected')
  }

  if (typeof accept === 'function' && !accept(file.type)) {
    throw new Error(
      kind === 'header'
        ? 'Unsupported file type for header media'
        : 'Use a JPEG, PNG, WebP, or GIF image',
    )
  }

  if (kind === 'thumbnail' && !isAllowedThumbnailType(file.type)) {
    throw new Error('Use a JPEG, PNG, WebP, or GIF image')
  }

  const presign = await presignUpload({
    fileName: file.name || 'upload.bin',
    contentType: file.type,
    kind,
  })

  const uploadUrl = presign?.uploadUrl
  const fileUrl = presign?.fileUrl
  if (!uploadUrl || !fileUrl) {
    throw new Error('Upload URL was not created')
  }

  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  })

  if (!response.ok) {
    throw new Error('Failed to upload file to storage')
  }

  return fileUrl
}

/** @deprecated Prefer uploadMediaFile */
export const uploadThumbnailFile = async (file) =>
  uploadMediaFile(file, { kind: 'thumbnail' })

/** @deprecated Prefer presignUpload */
export const presignThumbnail = async ({ fileName, contentType }) =>
  presignUpload({ fileName, contentType, kind: 'thumbnail' })
