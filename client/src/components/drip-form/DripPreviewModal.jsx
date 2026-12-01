import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getApiErrorMessages } from '../../api/drips'
import { resolveTemplates } from '../../api/templates'
import { LEAD_STATUSES } from './dripFormUtils'
import { SAMPLE_LEAD, mergeTemplatePreview } from './templatePreviewMerge'
import WhatsAppBubble from './WhatsAppBubble'

/**
 * Global day-wise drip preview — fetches DoubleTick templates by name,
 * substitutes form values, renders WhatsApp-style bubbles.
 */
export default function DripPreviewModal({ open, preview, onClose }) {
  const titleId = useId()
  const closeRef = useRef(null)
  const [templatesMap, setTemplatesMap] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const templateNamesKey = useMemo(() => {
    if (!preview?.days) return ''
    const names = []
    for (const day of preview.days) {
      for (const tpl of day.templates ?? []) {
        if (tpl.templateName) names.push(tpl.templateName)
      }
    }
    return [...new Set(names)].sort().join('\0')
  }, [preview])

  const templateNames = useMemo(
    () => (templateNamesKey ? templateNamesKey.split('\0') : []),
    [templateNamesKey],
  )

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

  useEffect(() => {
    if (!open || templateNames.length === 0) {
      setTemplatesMap({})
      setError(null)
      setLoading(false)
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    resolveTemplates(templateNames, { status: 'ALL' })
      .then((map) => {
        if (!cancelled) setTemplatesMap(map || {})
      })
      .catch((err) => {
        if (!cancelled) {
          setTemplatesMap({})
          setError(
            getApiErrorMessages(err)[0] || 'Failed to load templates from DoubleTick',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, templateNamesKey]) // eslint-disable-line react-hooks/exhaustive-deps -- names derived from key

  if (!open || !preview || typeof document === 'undefined') return null

  const leadLabel =
    LEAD_STATUSES.find((s) => s.value === preview.leadStatus)?.label ??
    preview.leadStatus

  const days = preview.days ?? []
  const templateCount = days.reduce(
    (sum, day) => sum + (day.templates?.length ?? 0),
    0,
  )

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
          relative z-10 flex max-h-[min(92vh,880px)] w-full max-w-2xl flex-col
          overflow-hidden rounded-[1.75rem] border border-white/70
          bg-background-elevated/95 shadow-glass backdrop-blur-glass
        "
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-white/50 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-primary-700 uppercase">
              Preview
            </p>
            <h2
              id={titleId}
              className="mt-1 truncate font-display text-xl font-semibold tracking-tight text-foreground"
            >
              {preview.name || 'Untitled drip'}
            </h2>
            <p className="mt-1 text-xs text-foreground-muted sm:text-sm">
              {days.length} day{days.length === 1 ? '' : 's'}
              <span className="mx-1.5">·</span>
              {templateCount} template{templateCount === 1 ? '' : 's'}
              {leadLabel ? (
                <>
                  <span className="mx-1.5">·</span>
                  Lead: {leadLabel}
                </>
              ) : null}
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

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16">
              <div className="size-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
              <p className="text-sm text-foreground-muted">
                Loading templates from DoubleTick…
              </p>
            </div>
          ) : error ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-danger-700">{error}</p>
              <p className="mt-2 text-xs text-foreground-muted">
                Check API key / network, then reopen Preview.
              </p>
            </div>
          ) : (
            <div
              className="px-4 py-5 sm:px-6"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #efeae2 0%, #e5ddd5 100%)',
              }}
            >
              {preview.description ? (
                <p className="mb-4 rounded-2xl bg-white/70 px-3.5 py-2.5 text-sm text-foreground-secondary backdrop-blur-sm">
                  {preview.description}
                </p>
              ) : null}

              <p className="mb-4 rounded-2xl bg-white/55 px-3.5 py-2 text-[11px] leading-relaxed text-foreground-muted backdrop-blur-sm">
                Lead fields use sample data for preview:{' '}
                <span className="font-semibold text-foreground-secondary">
                  {SAMPLE_LEAD['customer.name']}
                </span>
                {' · '}
                <span className="font-semibold text-foreground-secondary">
                  {SAMPLE_LEAD['customer.mobile']}
                </span>
              </p>

              {days.length === 0 ? (
                <p className="rounded-2xl bg-white/70 px-4 py-10 text-center text-sm text-foreground-muted">
                  No days to preview yet.
                </p>
              ) : (
                <div className="flex flex-col gap-6">
                  {days.map((day) => (
                    <section key={day.dayNumber} className="flex flex-col gap-3">
                      <div className="sticky top-0 z-[1] flex items-center justify-center">
                        <span className="rounded-full bg-[#e1f2fa] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#54656f] shadow-sm">
                          Day {day.dayNumber}
                        </span>
                      </div>

                      <div className="flex flex-col gap-4">
                        {(day.templates ?? []).map((tpl, index) => {
                          const dt =
                            templatesMap[tpl.templateName] ??
                            Object.entries(templatesMap).find(
                              ([key]) =>
                                key.toLowerCase() ===
                                String(tpl.templateName || '').toLowerCase(),
                            )?.[1] ??
                            null

                          const merged = mergeTemplatePreview(dt, tpl)

                          return (
                            <WhatsAppBubble
                              key={`${day.dayNumber}-${tpl.templateName}-${index}`}
                              message={merged}
                            />
                          )
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
