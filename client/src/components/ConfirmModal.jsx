import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

/**
 * Glass confirm dialog — Escape / backdrop cancel; Confirm runs the action.
 */
const ConfirmModal = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'default',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const titleId = useId()
  const descId = useId()
  const confirmRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    // Locking overflow hides the scrollbar and shifts the layout —
    // pad the body by the scrollbar width so width stays stable.
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth
    const prevOverflow = document.body.style.overflow
    const prevPaddingRight = document.body.style.paddingRight

    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) onCancel?.()
    }
    window.addEventListener('keydown', onKeyDown)
    confirmRef.current?.focus()

    return () => {
      document.body.style.overflow = prevOverflow
      document.body.style.paddingRight = prevPaddingRight
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, loading, onCancel])

  if (!open || typeof document === 'undefined') return null

  const confirmClass =
    tone === 'danger'
      ? 'bg-danger text-white hover:bg-danger-hover shadow-[0_6px_18px_rgb(239_68_68_/_0.28)]'
      : 'bg-primary text-on-primary hover:bg-primary-hover shadow-[0_6px_18px_rgb(249_115_22_/_0.32)]'

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      role="presentation"
    >
      <button
        type="button"
        aria-label="Close dialog"
        disabled={loading}
        className="absolute inset-0 bg-secondary-900/40 backdrop-blur-[2px] transition-opacity"
        onClick={() => {
          if (!loading) onCancel?.()
        }}
      />

      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="
          relative z-10 w-full max-w-md overflow-hidden rounded-[1.5rem]
          border border-white/70 bg-background-elevated/95 p-5 shadow-glass
          backdrop-blur-glass sm:p-6
        "
      >
        <h2
          id={titleId}
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          {title}
        </h2>
        {description ? (
          <p
            id={descId}
            className="mt-2 text-sm leading-relaxed text-foreground-secondary"
          >
            {description}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="
              inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold
              text-foreground-secondary transition-colors
              hover:bg-secondary-muted/60 hover:text-foreground
              disabled:cursor-not-allowed disabled:opacity-55
            "
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={[
              'inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors',
              'disabled:cursor-not-allowed disabled:opacity-55',
              confirmClass,
            ].join(' ')}
          >
            {loading ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default ConfirmModal
