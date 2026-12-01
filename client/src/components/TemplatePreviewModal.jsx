import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { mergeTemplatePreview } from './drip-form/templatePreviewMerge'
import WhatsAppBubble from './drip-form/WhatsAppBubble'

/**
 * Preview a single DoubleTick template as a WhatsApp bubble.
 * @param {{ open: boolean, template: object | null, onClose: () => void }} props
 */
export default function TemplatePreviewModal({ open, template, onClose }) {
  const titleId = useId()
  const closeRef = useRef(null)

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
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    closeRef.current?.focus()

    return () => {
      document.body.style.overflow = prevOverflow
      document.body.style.paddingRight = prevPaddingRight
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open || !template || typeof document === 'undefined') return null

  // Empty form shell — merge reads HEADER / BODY / CAROUSEL from DoubleTick
  const message = mergeTemplatePreview(template, {
    templateName: template.name,
    variables: [],
    header: null,
    cards: [],
    buttons: [],
  })

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="presentation"
    >
      <button
        type="button"
        aria-label="Close preview"
        className="absolute inset-0 bg-secondary-900/45 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="
          relative z-10 flex max-h-[min(92vh,860px)] w-full max-w-xl flex-col
          overflow-hidden rounded-[1.75rem] border border-white/70
          bg-background-elevated/95 shadow-glass backdrop-blur-glass
        "
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-white/50 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-primary-700 uppercase">
              Preview
            </p>
            <h2
              id={titleId}
              className="mt-1 truncate font-display text-lg font-semibold tracking-tight text-foreground"
            >
              {template.name}
            </h2>
            <p className="mt-1 text-xs text-foreground-muted">
              {[template.language, template.category, template.status]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="
              inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm
              font-semibold text-foreground-secondary transition-colors
              hover:bg-white/60 hover:text-foreground
            "
          >
            Close
          </button>
        </header>

        <div
          className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
          style={{
            backgroundImage:
              'linear-gradient(180deg, #efeae2 0%, #e5ddd5 100%)',
          }}
        >
          <WhatsAppBubble message={message} />
        </div>
      </div>
    </div>,
    document.body,
  )
}
