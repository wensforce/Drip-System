import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessages, listDrips } from '../api/drips'
import { listProducts } from '../api/products'
import { LEAD_STATUSES } from '../components/drip-form/dripFormUtils'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'DISABLED', label: 'Disabled' },
  { value: 'REJECTED', label: 'Rejected' },
]

const STATUS_META = {
  PENDING: {
    badge: 'border-border-alert bg-alert-muted/90 text-alert-700',
    label: 'Pending',
  },
  APPROVED: {
    badge: 'border-border-success bg-success-muted/90 text-success-600',
    label: 'Approved',
  },
  DISABLED: {
    badge: 'border-border bg-secondary-muted/90 text-secondary-700',
    label: 'Disabled',
  },
  REJECTED: {
    badge: 'border-border-danger bg-danger-muted/90 text-danger-700',
    label: 'Rejected',
  },
}

const Drips = () => {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('ALL')
  const [product, setProduct] = useState('')
  const [leadStatus, setLeadStatus] = useState('')
  const [products, setProducts] = useState([])
  const debouncedSearch = useDebouncedValue(search, 350)

  useEffect(() => {
    let cancelled = false
    listProducts({ page: 1 })
      .then((data) => {
        if (!cancelled) setProducts(data?.items ?? [])
      })
      .catch(() => {
        if (!cancelled) setProducts([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const fetchPage = useCallback(
    (page) =>
      listDrips({
        page,
        status: status === 'ALL' ? undefined : status,
        search: debouncedSearch,
        product: product || undefined,
        leadStatus: leadStatus || undefined,
      }),
    [status, debouncedSearch, product, leadStatus],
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
    deps: [status, debouncedSearch, product, leadStatus],
  })

  const errorMessages = error ? getApiErrorMessages(error) : []

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Drips
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            {isInitialLoading
              ? 'Loading campaigns…'
              : `${total} campaign${total === 1 ? '' : 's'}`}
          </p>
        </div>

        <Link
          to="/drips/new"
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
              placeholder="Search drips"
              className="
                h-10 w-full rounded-full border border-white/70 bg-white/55 pr-3 pl-10 text-sm
                text-foreground shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)] outline-none
                placeholder:text-foreground-muted
                focus:bg-white/75 focus:ring-2 focus:ring-primary/20
              "
            />
          </label>

          <label className="shrink-0 sm:w-48">
            <span className="sr-only">Product</span>
            <select
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              className="
                h-10 w-full rounded-full border border-white/70 bg-white/55 px-3.5 text-sm
                text-foreground shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)] outline-none
                focus:bg-white/75 focus:ring-2 focus:ring-primary/20
              "
            >
              <option value="">All products</option>
              {products.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="shrink-0 sm:w-48">
            <span className="sr-only">Lead status</span>
            <select
              value={leadStatus}
              onChange={(e) => setLeadStatus(e.target.value)}
              className="
                h-10 w-full rounded-full border border-white/70 bg-white/55 px-3.5 text-sm
                text-foreground shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)] outline-none
                focus:bg-white/75 focus:ring-2 focus:ring-primary/20
              "
            >
              <option value="">All lead statuses</option>
              {LEAD_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="liquid-glass h-64 animate-pulse rounded-[1.5rem]"
              aria-hidden
            />
          ))}
        </div>
      ) : error && items.length === 0 ? (
        <div className="liquid-glass rounded-[1.5rem] px-6 py-14 text-center">
          <p className="text-sm text-danger">
            {errorMessages[0] || 'Failed to load drips.'}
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
          No drips match.
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((drip) => (
              <li key={drip.id}>
                <Link
                  to={`/drips/${drip.id}`}
                  className="block h-full rounded-[1.5rem] text-inherit hover:text-inherit focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                >
                  <DripCard drip={drip} />
                </Link>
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
    </div>
  )
}

/** Distinct campaign days, using the same grouping as the drip detail page. */
  function countDripDays(steps) {
    const sorted = [...(steps ?? [])].sort(
      (a, b) => (a.stepOrder ?? 0) - (b.stepOrder ?? 0),
    )
    const days = new Set()
    let nextAutoDay = 1

    for (const step of sorted) {
      let dayNum = Number(step.dayNumber) >= 1 ? Number(step.dayNumber) : null
      if (dayNum == null) {
        dayNum =
          step.type === 'delayed' ? Math.max(1, nextAutoDay - 1) : nextAutoDay
        if (step.type !== 'delayed') nextAutoDay += 1
      } else {
        nextAutoDay = Math.max(nextAutoDay, dayNum + 1)
      }
      days.add(dayNum)
    }

    return days.size
  }

function DripCard({ drip }) {
  const meta = STATUS_META[drip.status] ?? STATUS_META.DISABLED
  const steps = drip.steps?.length ?? 0
  const days = countDripDays(drip.steps)

  return (
    <article className="liquid-glass group flex h-full flex-col overflow-hidden rounded-[1.5rem] transition-transform duration-200 hover:-translate-y-1">
      <div className="relative aspect-[16/10] overflow-hidden">
        <Thumbnail name={drip.name} src={drip.thumbnail} />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/25 via-transparent to-white/20"
        />
        <span
          className={[
            'absolute top-3 left-3 inline-flex items-center rounded-full border px-2.5 py-0.5',
            'text-[0.65rem] font-semibold tracking-wide uppercase backdrop-blur-md',
            meta.badge,
          ].join(' ')}
        >
          {meta.label}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 border-t border-white/40 p-4">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold tracking-tight text-foreground">
            {drip.name}
          </h2>
          <p className="mt-1 line-clamp-2 text-sm leading-snug text-foreground-secondary">
            {drip.description || 'No description'}
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/35 pt-3 text-xs text-foreground-muted">
          {drip.product?.name ? (
            <>
              <span className="truncate">{drip.product.name}</span>
              <span aria-hidden>·</span>
            </>
          ) : null}
          <span>
            {days} day{days === 1 ? '' : 's'}
          </span>
          <span aria-hidden>·</span>
          <span>
            {steps} step{steps === 1 ? '' : 's'}
          </span>
          <span aria-hidden>·</span>
          <span>{formatDate(drip.createdAt)}</span>
          {drip.createdBy?.email ? (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">{drip.createdBy.email}</span>
            </>
          ) : null}
        </div>
      </div>
    </article>
  )
}

function Thumbnail({ name, src }) {
  const [failed, setFailed] = useState(!src)
  const initial = (name || '?').trim().charAt(0).toUpperCase()

  if (failed) {
    return (
      <div
        className="
          flex size-full items-center justify-center
          bg-white/25 text-3xl font-semibold text-primary-700/50
          backdrop-blur-sm
        "
        aria-hidden
      >
        {initial}
      </div>
    )
  }

  return (
    <img
      src={src}
      alt=""
      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      onError={() => setFailed(true)}
    />
  )
}

function formatDate(iso) {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return '—'
  }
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

export default Drips
