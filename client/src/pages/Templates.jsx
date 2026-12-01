import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessages } from '../api/drips'
import { listTemplates } from '../api/templates'
import TemplatePreviewModal from '../components/TemplatePreviewModal'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'PAUSED', label: 'Paused' },
]

const STATUS_META = {
  APPROVED: {
    badge: 'border-border-success bg-success-muted/90 text-success-600',
    label: 'Approved',
  },
  PENDING: {
    badge: 'border-border-alert bg-alert-muted/90 text-alert-700',
    label: 'Pending',
  },
  REJECTED: {
    badge: 'border-border-danger bg-danger-muted/90 text-danger-700',
    label: 'Rejected',
  },
  PAUSED: {
    badge: 'border-border bg-secondary-muted/90 text-secondary-700',
    label: 'Paused',
  },
}

const Templates = () => {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('ALL')
  const [preview, setPreview] = useState(null)
  const debouncedSearch = useDebouncedValue(search, 350)

  const fetchPage = useCallback(
    (page) =>
      listTemplates({
        page,
        status,
        search: debouncedSearch,
      }),
    [status, debouncedSearch],
  )

  const {
    items,
    total,
    hasMore,
    isInitialLoading,
    isFetchingMore,
    error,
    sentinelRef,
    retry,
  } = useInfiniteScroll({
    fetchPage,
    deps: [status, debouncedSearch],
  })

  const errorMessages = error ? getApiErrorMessages(error) : []

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Templates
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            {isInitialLoading
              ? 'Loading templates…'
              : `${total} template${total === 1 ? '' : 's'}`}
          </p>
        </div>

        <Link
          to="/templates/new"
          className="
            inline-flex h-10 items-center justify-center gap-2 rounded-full
            bg-primary px-5 text-sm font-semibold text-on-primary
            shadow-[0_8px_24px_rgb(249_115_22_/_0.35)]
            transition-colors hover:bg-primary-hover active:bg-primary-active
          "
        >
          <PlusIcon className="size-4" />
          Create
        </Link>
      </header>

      <div className="liquid-glass rounded-[1.5rem] p-2 sm:p-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search</span>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, language, category…"
              className="
                h-10 w-full rounded-full border border-white/70 bg-white/55 pr-3 pl-10 text-sm
                text-foreground shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)] outline-none
                placeholder:text-foreground-muted
                focus:bg-white/75 focus:ring-2 focus:ring-primary/20
              "
            />
          </label>

          <div
            role="tablist"
            aria-label="Status"
            className="
              flex gap-1 overflow-x-auto px-0.5
              [-ms-overflow-style:none] [scrollbar-width:none]
              [&::-webkit-scrollbar]:hidden
            "
          >
            {STATUS_FILTERS.map((f) => {
              const active = status === f.value
              return (
                <button
                  key={f.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatus(f.value)}
                  className={[
                    'h-9 shrink-0 rounded-full px-3.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary text-on-primary shadow-[0_6px_16px_rgb(249_115_22_/_0.3)]'
                      : 'bg-white/40 text-foreground-secondary hover:bg-white/65 hover:text-foreground',
                  ].join(' ')}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {isInitialLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="liquid-glass h-24 animate-pulse rounded-[1.25rem]"
              aria-hidden
            />
          ))}
        </div>
      ) : error && items.length === 0 ? (
        <div className="liquid-glass rounded-[1.5rem] px-6 py-14 text-center">
          <p className="text-sm text-danger">
            {errorMessages[0] || 'Failed to load templates.'}
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
          >
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="liquid-glass rounded-[1.5rem] px-6 py-14 text-center text-sm text-foreground-muted">
          No templates match.
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {items.map((tpl) => (
              <li key={tpl.id || tpl.name}>
                <TemplateRow template={tpl} onPreview={() => setPreview(tpl)} />
              </li>
            ))}
          </ul>

          <div
            ref={sentinelRef}
            className="flex min-h-10 items-center justify-center py-2"
            aria-hidden={!hasMore && !isFetchingMore}
          >
            {isFetchingMore ? (
              <p className="text-sm text-foreground-muted">Loading more…</p>
            ) : error ? (
              <button
                type="button"
                onClick={retry}
                className="text-sm font-medium text-primary hover:text-primary-hover"
              >
                Couldn’t load more — retry
              </button>
            ) : hasMore ? (
              <span className="sr-only">Scroll for more</span>
            ) : items.length > 0 ? (
              <p className="text-xs text-foreground-muted">You’re all caught up</p>
            ) : null}
          </div>
        </>
      )}

      <TemplatePreviewModal
        open={Boolean(preview)}
        template={preview}
        onClose={() => setPreview(null)}
      />
    </div>
  )
}

function TemplateRow({ template, onPreview }) {
  const statusKey = String(template.status || '').toUpperCase()
  const meta = STATUS_META[statusKey] ?? STATUS_META.PAUSED
  const headerFormat = findHeaderFormat(template)

  return (
    <article className="liquid-glass flex flex-col gap-3 rounded-[1.25rem] p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-sm font-semibold tracking-tight text-foreground sm:text-base">
            {template.name}
          </h2>
          <span
            className={[
              'inline-flex items-center rounded-full border px-2 py-0.5',
              'text-[0.65rem] font-semibold tracking-wide uppercase backdrop-blur-md',
              meta.badge,
            ].join(' ')}
          >
            {meta.label}
          </span>
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-foreground-muted">
          {template.language ? <span>{template.language}</span> : null}
          {template.language && template.category ? <span aria-hidden>·</span> : null}
          {template.category ? <span>{template.category}</span> : null}
          {headerFormat ? (
            <>
              <span aria-hidden>·</span>
              <span>{headerFormat}</span>
            </>
          ) : null}
          {template.wabaPhoneNumber ? (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">{template.wabaPhoneNumber}</span>
            </>
          ) : null}
        </p>
      </div>

      <button
        type="button"
        onClick={onPreview}
        className="
          inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start
          rounded-full bg-white/55 px-4 text-sm font-semibold text-foreground-secondary
          shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)] transition-colors
          hover:bg-white/80 hover:text-foreground sm:self-center
        "
      >
        <EyeIcon className="size-3.5" />
        Preview
      </button>
    </article>
  )
}

function findHeaderFormat(template) {
  const header = (template.components ?? []).find(
    (c) => String(c?.type || '').toUpperCase() === 'HEADER',
  )
  if (!header?.format) {
    if (/carousel/i.test(String(template.name || ''))) return 'Carousel'
    return null
  }
  return String(header.format).charAt(0) + String(header.format).slice(1).toLowerCase()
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

function SearchIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

function EyeIcon({ className }) {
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
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export default Templates
