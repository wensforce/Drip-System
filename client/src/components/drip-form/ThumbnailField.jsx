import { useId, useRef, useState } from 'react'
import { getApiErrorMessages } from '../../api/drips'
import {
  isAllowedThumbnailType,
  uploadThumbnailFile,
} from '../../api/uploads'
import { useImageCrop } from '../../hooks/useImageCrop'
import ImageCropModal from './ImageCropModal'

const MODES = [
  { value: 'upload', label: 'Upload' },
  { value: 'link', label: 'Link' },
]

/**
 * Thumbnail via file upload (presigned S3) or pasteable URL.
 * Uploaded files are cropped to 16:9 first (react-easy-crop);
 * pasted links are used as-is.
 * Always writes the final public URL into `value`.
 */
export default function ThumbnailField({
  value,
  onChange,
  inputClass,
  disabled = false,
}) {
  const inputId = useId()
  const fileRef = useRef(null)
  const [mode, setMode] = useState(() => (value?.trim() ? 'link' : 'upload'))
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(null)
  const [previewBroken, setPreviewBroken] = useState(false)
  const cropper = useImageCrop()

  const thumbnail = value?.trim() || ''

  const switchMode = (next) => {
    if (disabled || uploading) return
    setMode(next)
    setUploadError(null)
  }

  /** Step 1: validate the picked file, then open the 16:9 crop dialog. */
  const handleFile = (file) => {
    if (!file || disabled || uploading) return

    if (!isAllowedThumbnailType(file.type)) {
      setUploadError('Use a JPEG, PNG, WebP, or GIF image')
      if (fileRef.current) fileRef.current.value = ''
      return
    }

    setUploadError(null)
    cropper.start(file)
  }

  const cancelCrop = () => {
    cropper.cancel()
    if (fileRef.current) fileRef.current.value = ''
  }

  /** Step 2: crop, then upload only the selected 16:9 area. */
  const confirmCrop = async () => {
    const cropped = await cropper.confirm()
    if (!cropped) return

    setUploading(true)
    setUploadError(null)
    setPreviewBroken(false)

    try {
      const fileUrl = await uploadThumbnailFile(cropped)
      onChange?.(fileUrl)
    } catch (err) {
      const apiMessage = err?.response
        ? getApiErrorMessages(err)[0]
        : null
      setUploadError(apiMessage || err?.message || 'Failed to upload thumbnail')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const clearThumbnail = () => {
    if (disabled || uploading) return
    onChange?.('')
    setPreviewBroken(false)
    setUploadError(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-foreground-secondary">
          Thumbnail
        </span>
        <div
          role="tablist"
          aria-label="Thumbnail source"
          className="flex gap-1 rounded-full bg-white/45 p-0.5"
        >
          {MODES.map((m) => {
            const active = mode === m.value
            return (
              <button
                key={m.value}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={disabled || uploading}
                onClick={() => switchMode(m.value)}
                className={[
                  'h-8 rounded-full px-3 text-xs font-semibold transition-colors',
                  'disabled:cursor-not-allowed disabled:opacity-55',
                  active
                    ? 'bg-primary text-on-primary shadow-[0_4px_12px_rgb(249_115_22_/_0.28)]'
                    : 'text-foreground-secondary hover:bg-white/65 hover:text-foreground',
                ].join(' ')}
              >
                {m.label}
              </button>
            )
          })}
        </div>
      </div>

      {mode === 'upload' ? (
        <div
          className={[
            'rounded-2xl border border-dashed border-border-strong bg-background-elevated/70 px-4 py-5',
            uploading ? 'opacity-70' : '',
          ].join(' ')}
        >
          <input
            ref={fileRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            disabled={disabled || uploading}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-muted text-primary-700">
              <UploadIcon className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                {uploading ? 'Uploading…' : 'Upload an image'}
              </p>
              <p className="mt-0.5 text-xs text-foreground-muted">
                JPEG, PNG, WebP, or GIF · cropped to 16:9
              </p>
            </div>
            <label
              htmlFor={inputId}
              className={[
                'inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full bg-primary px-4',
                'text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover',
                disabled || uploading
                  ? 'pointer-events-none opacity-55'
                  : '',
              ].join(' ')}
            >
              {uploading ? 'Please wait' : thumbnail ? 'Replace' : 'Choose file'}
            </label>
          </div>
        </div>
      ) : (
        <label className="block">
          <span className="sr-only">Thumbnail URL</span>
          <input
            type="url"
            value={value ?? ''}
            onChange={(e) => {
              setPreviewBroken(false)
              setUploadError(null)
              onChange?.(e.target.value)
            }}
            placeholder="https://…"
            disabled={disabled || uploading}
            className={inputClass}
          />
        </label>
      )}

      {uploadError ? (
        <p className="text-sm text-danger-700">{uploadError}</p>
      ) : null}

      {thumbnail && !previewBroken ? (
        <div className="relative overflow-hidden rounded-2xl border border-white/70 bg-white/40">
          <img
            src={thumbnail}
            alt=""
            className="aspect-video w-full object-cover"
            onError={() => setPreviewBroken(true)}
          />
          <button
            type="button"
            onClick={clearThumbnail}
            disabled={disabled || uploading}
            className="
              absolute top-2.5 right-2.5 inline-flex h-8 items-center rounded-full
              border border-white/70 bg-white/85 px-3 text-xs font-semibold
              text-foreground-secondary backdrop-blur-sm transition-colors
              hover:bg-white hover:text-foreground
              disabled:cursor-not-allowed disabled:opacity-55
            "
          >
            Remove
          </button>
        </div>
      ) : null}

      {thumbnail && previewBroken ? (
        <div className="rounded-2xl border border-border-alert bg-alert-muted/40 px-4 py-3 text-sm text-alert-700">
          Preview unavailable — check the URL, or upload a new image.
          <button
            type="button"
            onClick={clearThumbnail}
            disabled={disabled || uploading}
            className="ml-2 font-semibold underline underline-offset-2 disabled:opacity-55"
          >
            Clear
          </button>
        </div>
      ) : null}

      <ImageCropModal
        open={cropper.isOpen}
        imageSrc={cropper.imageSrc}
        aspect={cropper.aspect}
        crop={cropper.crop}
        zoom={cropper.zoom}
        onCropChange={cropper.setCrop}
        onZoomChange={cropper.setZoom}
        onCropComplete={cropper.onCropComplete}
        canConfirm={cropper.canConfirm}
        processing={cropper.processing}
        error={cropper.error}
        onConfirm={confirmCrop}
        onCancel={cancelCrop}
      />
    </div>
  )
}

function UploadIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 16V5" />
      <path d="M8 9l4-4 4 4" />
      <path d="M4 18h16" />
    </svg>
  )
}
