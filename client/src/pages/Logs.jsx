import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getApiErrorMessages } from '../api/drips'
import { listDripLogs } from '../api/dripLogs'
import LogCard from '../components/LogCard'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'SENT', label: 'Sent' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SKIPPED', label: 'Skipped' },
]

const Logs = () => {
  const [searchParams] = useSearchParams()
  const dripIdFilter = searchParams.get('dripId') || undefined

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('ALL')
  const debouncedSearch = useDebouncedValue(search, 350)

  const fetchPage = useCallback(
    (page) =>
      listDripLogs({
        page,
        status: status === 'ALL' ? undefined : status,
        search: debouncedSearch,
        dripId: dripIdFilter,
      }),
    [status, debouncedSearch, dripIdFilter],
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
    deps: [status, debouncedSearch, dripIdFilter],
  })

  const errorMessages = error ? getApiErrorMessages(error) : []

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Drip logs
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          {isInitialLoading
            ? 'Loading send history…'
            : `${total} log${total === 1 ? '' : 's'}${
                dripIdFilter ? ' for this drip' : ''
              }`}
        </p>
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
              placeholder="Search lead, mobile, template…"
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
            {errorMessages[0] || 'Failed to load logs.'}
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
          No logs match.
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {items.map((log) => (
              <li key={log.id}>
                <Link
                  to={`/logs/${log.id}`}
                  className="block rounded-[1.25rem] text-inherit hover:text-inherit focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                >
                  <LogCard log={log} />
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

export default Logs
