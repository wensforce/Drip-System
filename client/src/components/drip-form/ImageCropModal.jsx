import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import Cropper from 'react-easy-crop'

const MIN_ZOOM = 1
const MAX_ZOOM = 4

const CROP_AREA_STYLE = {
  border: '2px solid rgb(255 255 255 / 0.95)',
  borderRadius: '0.75rem',
  // react-easy-crop paints the dimmed outside area with a box-shadow using `color`.
  color: 'rgb(15 23 42 / 0.55)',
}

/**
 * Glass modal around react-easy-crop with a fixed aspect ratio.
 * Drive it with the `useImageCrop` hook.
 */
export default function ImageCropModal({
  open,
  title = 'Crop thumbnail',
  description = 'Drag the image to reposition it, and zoom to fit.',
  ratioLabel = '16:9',
  imageSrc,
  aspect,
  crop,
  zoom,
  onCropChange,
  onZoomChange,
  onCropComplete,
  canConfirm = true,
  processing = false,
  error = null,
  confirmLabel = 'Crop & use',
  onConfirm,
  onCancel,
}) {
  const titleId = useId()
  const zoomId = useId()

  useEffect(() => {
    if (!open) return undefined

    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth
    const prevOverflow = document.body.style.overflow
    const prevPaddingRight = document.body.style.paddingRight

    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !processing) onCancel?.()
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = prevOverflow
      document.body.style.paddingRight = prevPaddingRight
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, processing, onCancel])

  if (!open || !imageSrc || typeof document === 'undefined') return null

  const zoomPercent = ((zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100
  const isDirty = zoom !== MIN_ZOOM || crop?.x !== 0 || crop?.y !== 0

  const reset = () => {
    onCropChange?.({ x: 0, y: 0 })
    onZoomChange?.(MIN_ZOOM)
  }

  const nudgeZoom = (delta) => {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom + delta))
    onZoomChange?.(Number(next.toFixed(2)))
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="presentation"
    >
      <button
        type="button"
        aria-label="Close dialog"
        disabled={processing}
        className="absolute inset-0 bg-secondary-900/50 backdrop-blur-sm"
        onClick={() => {
          if (!processing) onCancel?.()
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="
          relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col
          overflow-hidden rounded-[1.75rem] border border-white/70
          bg-background-elevated/95 shadow-glass backdrop-blur-glass
        "
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id={titleId}
                className="font-display text-lg font-semibold tracking-tight text-foreground"
              >
                {title}
              </h2>
              <span className="rounded-full bg-primary-muted px-2 py-0.5 text-[11px] font-semibold tracking-wide text-primary-700">
                {ratioLabel}
              </span>
            </div>
            {description ? (
              <p className="mt-1 text-sm text-foreground-muted">
                {description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            aria-label="Close"
            disabled={processing}
            onClick={onCancel}
            className="
              -mt-1 -mr-1 inline-flex size-9 shrink-0 items-center justify-center
              rounded-full text-foreground-muted transition-colors
              hover:bg-secondary-muted/70 hover:text-foreground
              disabled:cursor-not-allowed disabled:opacity-55
            "
          >
            <CloseIcon className="size-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
          <div
            className="
              relative mt-4 aspect-video w-full overflow-hidden rounded-2xl
              bg-secondary-900 shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.08)]
            "
          >
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              objectFit="cover"
              showGrid
              style={{ cropAreaStyle: CROP_AREA_STYLE }}
              onCropChange={onCropChange}
              onZoomChange={onZoomChange}
              onCropComplete={onCropComplete}
            />
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-secondary-900/65 px-3 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
              Drag to reposition · scroll to zoom
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/55 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)]">
            <button
              type="button"
              aria-label="Zoom out"
              disabled={processing || zoom <= MIN_ZOOM}
              onClick={() => nudgeZoom(-0.25)}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-secondary transition-colors hover:bg-white/80 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <MinusIcon className="size-4" />
            </button>

            <label htmlFor={zoomId} className="sr-only">
              Zoom
            </label>
            <input
              id={zoomId}
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={processing}
              onChange={(e) => onZoomChange?.(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, var(--color-primary) ${zoomPercent}%, rgb(15 23 42 / 0.12) ${zoomPercent}%)`,
              }}
              className="
                h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full
                focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary
                disabled:cursor-not-allowed disabled:opacity-55
                [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2
                [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-primary
                [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgb(249_115_22_/_0.45)]
                [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full
                [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white
                [&::-moz-range-thumb]:bg-primary
              "
            />

            <button
              type="button"
              aria-label="Zoom in"
              disabled={processing || zoom >= MAX_ZOOM}
              onClick={() => nudgeZoom(0.25)}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-secondary transition-colors hover:bg-white/80 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <PlusIcon className="size-4" />
            </button>

            <span className="w-11 shrink-0 text-right text-xs font-semibold tabular-nums text-foreground-secondary">
              {zoom.toFixed(1)}×
            </span>
          </div>

          {error ? (
            <p className="mt-3 rounded-xl border border-border-danger bg-danger-muted/40 px-3 py-2 text-sm text-danger-700">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={processing || !isDirty}
              onClick={reset}
              className="
                inline-flex h-10 items-center rounded-full px-3 text-sm font-semibold
                text-foreground-muted transition-colors hover:text-foreground
                disabled:cursor-not-allowed disabled:opacity-40
              "
            >
              Reset
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={processing}
                onClick={onCancel}
                className="
                  inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold
                  text-foreground-secondary transition-colors
                  hover:bg-secondary-muted/60 hover:text-foreground
                  disabled:cursor-not-allowed disabled:opacity-55
                "
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processing || !canConfirm}
                onClick={onConfirm}
                className="
                  inline-flex h-10 items-center justify-center rounded-full bg-primary px-5
                  text-sm font-semibold text-on-primary transition-colors
                  shadow-[0_8px_24px_rgb(249_115_22_/_0.35)] hover:bg-primary-hover
                  disabled:cursor-not-allowed disabled:opacity-55
                "
              >
                {processing ? 'Please wait…' : confirmLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function CloseIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

function MinusIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M5 12h14" />
    </svg>
  )
}

function PlusIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}
