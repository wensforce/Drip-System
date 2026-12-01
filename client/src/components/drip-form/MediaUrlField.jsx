import { useId, useRef, useState } from 'react'
import { getApiErrorMessages } from '../../api/drips'
import { uploadMediaFile } from '../../api/uploads'

const MODES = [
  { value: 'upload', label: 'Upload' },
  { value: 'link', label: 'Link' },
]

/**
 * Media URL via S3 upload or pasteable link.
 * @param {'image' | 'video'} mediaType
 */
export default function MediaUrlField({
  value,
  onChange,
  mediaType = 'image',
  inputClass,
  disabled = false,
  kind = 'header',
}) {
  const inputId = useId()
  const fileRef = useRef(null)
  const [mode, setMode] = useState(() => (value?.trim() ? 'link' : 'upload'))
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(null)
  const [previewBroken, setPreviewBroken] = useState(false)

  const url = value?.trim() || ''
  const isVideo = mediaType === 'video'
  const acceptAttr = isVideo
    ? 'video/mp4,video/webm,video/quicktime'
    : 'image/jpeg,image/png,image/webp,image/gif'
  const hint = isVideo
    ? 'MP4, WebM, or MOV'
    : 'JPEG, PNG, WebP, or GIF'

  const switchMode = (next) => {
    if (disabled || uploading) return
    setMode(next)
    setUploadError(null)
  }

  const handleFile = async (file) => {
    if (!file || disabled || uploading) return

    const okType = isVideo
      ? file.type.startsWith('video/')
      : file.type.startsWith('image/')

    if (!okType) {
      setUploadError(
        isVideo
          ? 'Choose a video file (MP4, WebM, or MOV)'
          : 'Choose an image file (JPEG, PNG, WebP, or GIF)',
      )
      return
    }

    setUploading(true)
    setUploadError(null)
    setPreviewBroken(false)

    try {
      const fileUrl = await uploadMediaFile(file, {
        kind,
        accept: (type) =>
          isVideo ? type.startsWith('video/') : type.startsWith('image/'),
      })
      onChange?.(fileUrl)
      setMode('link')
    } catch (err) {
      const apiMessage = err?.response
        ? getApiErrorMessages(err)[0]
        : null
      setUploadError(apiMessage || err?.message || 'Failed to upload file')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const clear = () => {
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
          {isVideo ? 'Video' : 'Image'} URL
        </span>
        <div
          role="tablist"
          aria-label="Media source"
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
            'rounded-2xl border border-dashed border-border-strong bg-background-elevated/70 px-4 py-4',
            uploading ? 'opacity-70' : '',
          ].join(' ')}
        >
          <input
            ref={fileRef}
            id={inputId}
            type="file"
            accept={acceptAttr}
            className="sr-only"
            disabled={disabled || uploading}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                {uploading
                  ? 'Uploading…'
                  : isVideo
                    ? 'Upload a video'
                    : 'Upload an image'}
              </p>
              <p className="mt-0.5 text-xs text-foreground-muted">{hint}</p>
            </div>
            <label
              htmlFor={inputId}
              className={[
                'inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full bg-primary px-4',
                'text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover',
                disabled || uploading ? 'pointer-events-none opacity-55' : '',
              ].join(' ')}
            >
              {uploading ? 'Please wait' : url ? 'Replace' : 'Choose file'}
            </label>
          </div>
        </div>
      ) : (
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
      )}

      {uploadError ? (
        <p className="text-sm text-danger-700">{uploadError}</p>
      ) : null}

      {url && !previewBroken ? (
        <div className="relative overflow-hidden rounded-2xl border border-white/70 bg-white/40">
          {isVideo ? (
            <video
              src={url}
              controls
              className="aspect-video w-full bg-black/80 object-contain"
              onError={() => setPreviewBroken(true)}
            />
          ) : (
            <img
              src={url}
              alt=""
              className="aspect-[2/1] w-full object-cover"
              onError={() => setPreviewBroken(true)}
            />
          )}
          <button
            type="button"
            onClick={clear}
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

      {url && previewBroken ? (
        <div className="rounded-2xl border border-border-alert bg-alert-muted/40 px-4 py-3 text-sm text-alert-700">
          Preview unavailable — check the URL, or upload a new file.
          <button
            type="button"
            onClick={clear}
            disabled={disabled || uploading}
            className="ml-2 font-semibold underline underline-offset-2 disabled:opacity-55"
          >
            Clear
          </button>
        </div>
      ) : null}
    </div>
  )
}
