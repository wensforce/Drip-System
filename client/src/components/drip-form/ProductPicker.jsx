import { useEffect, useId, useRef, useState } from 'react'
import { getApiErrorMessages } from '../../api/drips'
import { listProducts } from '../../api/products'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'

/**
 * Searchable product combobox (server-side search via GET /products?search=).
 *
 * - Focus / click opens the list, typing filters it (debounced).
 * - Arrow keys + Enter select, Escape closes.
 * - `selectedName` is shown while the list is closed.
 */
export default function ProductPicker({
  value = '',
  selectedName = '',
  onSelect,
  onClear,
  disabled = false,
  inputClass = '',
}) {
  const listId = useId()
  const rootRef = useRef(null)
  const inputRef = useRef(null)

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)
  // Results are keyed by the request that produced them, so "loading" can be
  // derived instead of set synchronously inside the effect.
  const [result, setResult] = useState({ key: null, items: [], error: null })

  const debounced = useDebouncedValue(query, 250)
  const requestKey = open ? `${debounced.trim()}|${reloadKey}` : null

  useEffect(() => {
    if (requestKey === null) return undefined

    let cancelled = false
    const search = debounced.trim()

    listProducts({ page: 1, search: search || undefined })
      .then((data) => {
        if (cancelled) return
        setResult({ key: requestKey, items: data?.items ?? [], error: null })
      })
      .catch((err) => {
        if (cancelled) return
        setResult({
          key: requestKey,
          items: [],
          error:
            (err?.response ? getApiErrorMessages(err)[0] : err?.message) ||
            'Failed to load products',
        })
      })

    return () => {
      cancelled = true
    }
    // `debounced` is captured by `requestKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey])

  // Close on outside click.
  useEffect(() => {
    if (!open) return undefined
    const onDocMouseDown = (e) => {
      if (!rootRef.current?.contains(e.target)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onDocMouseDown)
    return () => document.removeEventListener('mousedown', onDocMouseDown)
  }, [open])

  const items = result.items
  const loading =
    open && (result.key !== requestKey || query.trim() !== debounced.trim())
  const activeIndex = Math.min(active, Math.max(items.length - 1, 0))
  const showList = open && !disabled

  // Keep the keyboard-highlighted option visible.
  useEffect(() => {
    if (!showList) return
    document
      .getElementById(`${listId}-opt-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, showList, listId, items])

  const openList = () => {
    if (disabled) return
    setOpen(true)
  }

  const closeList = () => {
    setOpen(false)
    setQuery('')
  }

  const choose = (product) => {
    onSelect?.(product)
    closeList()
  }

  const handleKeyDown = (e) => {
    if (disabled) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) {
        openList()
        return
      }
      setActive(Math.min(activeIndex + 1, Math.max(items.length - 1, 0)))
      return
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (open) setActive(Math.max(activeIndex - 1, 0))
      return
    }

    if (e.key === 'Enter') {
      // Never let Enter submit the surrounding form from this field.
      e.preventDefault()
      if (open && !loading && items[activeIndex]) choose(items[activeIndex])
      return
    }

    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault()
        closeList()
      }
      return
    }

    if (e.key === 'Tab') closeList()
  }

  const hasSelection = Boolean(value && selectedName)
  const inputValue = open ? query : hasSelection ? selectedName : ''
  const placeholder =
    open && hasSelection ? selectedName : 'Search and select a product…'

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Product"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showList && items[activeIndex]
              ? `${listId}-opt-${activeIndex}`
              : undefined
          }
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={inputValue}
          placeholder={placeholder}
          onFocus={openList}
          onClick={openList}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            openList()
          }}
          className={[
            inputClass,
            'pl-10',
            hasSelection ? 'pr-20' : 'pr-10',
            hasSelection && !open ? 'font-medium' : '',
            'disabled:cursor-not-allowed disabled:opacity-60',
          ].join(' ')}
        />

        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-0.5">
          {hasSelection && !disabled ? (
            <button
              type="button"
              aria-label="Clear product"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onClear?.()
                setQuery('')
                inputRef.current?.focus()
              }}
              className="inline-flex size-7 items-center justify-center rounded-full text-foreground-muted transition-colors hover:bg-secondary-muted/70 hover:text-foreground"
            >
              <CloseIcon className="size-3.5" />
            </button>
          ) : null}
          <span
            aria-hidden
            className="pointer-events-none inline-flex size-7 items-center justify-center text-foreground-muted"
          >
            <ChevronIcon
              className={[
                'size-4 transition-transform',
                showList ? 'rotate-180' : '',
              ].join(' ')}
            />
          </span>
        </div>
      </div>

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Products"
          className="
            absolute z-30 mt-1.5 max-h-64 w-full overflow-auto rounded-xl
            border border-secondary-300 bg-white py-1 shadow-lg
          "
        >
          {loading && items.length === 0 ? (
            <li className="px-3.5 py-2.5 text-sm text-foreground-muted">
              Searching…
            </li>
          ) : result.error && !loading ? (
            <li className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-danger-700">
              <span className="min-w-0 truncate">{result.error}</span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setReloadKey((k) => k + 1)}
                className="shrink-0 font-semibold underline underline-offset-2"
              >
                Retry
              </button>
            </li>
          ) : items.length === 0 ? (
            <li className="px-3.5 py-2.5 text-sm text-foreground-muted">
              {query.trim()
                ? `No products match “${query.trim()}”`
                : 'No products yet. Ask an admin to add one.'}
            </li>
          ) : (
            items.map((product, index) => {
              const isActive = index === activeIndex
              const isSelected = product.id === value
              return (
                <li
                  key={product.id}
                  id={`${listId}-opt-${index}`}
                  role="option"
                  aria-selected={isSelected}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(product)}
                    className={[
                      'flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors',
                      isActive ? 'bg-primary-muted/60' : 'hover:bg-primary-muted/40',
                    ].join(' ')}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {product.name}
                      </span>
                      {product.description ? (
                        <span className="mt-0.5 block truncate text-xs text-foreground-muted">
                          {product.description}
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <CheckIcon className="size-4 shrink-0 text-primary-700" />
                    ) : null}
                  </button>
                </li>
              )
            })
          )}

          {loading && items.length > 0 ? (
            <li className="px-3.5 py-1.5 text-xs text-foreground-muted">
              Updating…
            </li>
          ) : null}
        </ul>
      ) : null}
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
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

function ChevronIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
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

function CheckIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}
