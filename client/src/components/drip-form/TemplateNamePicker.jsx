import { useEffect, useId, useRef, useState } from 'react'
import { listTemplates } from '../../api/templates'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'

/**
 * Search + select an approved WhatsApp template by name.
 */
export default function TemplateNamePicker({
  value = '',
  selectedName = '',
  onQueryChange,
  onSelect,
  onClear,
  disabled = false,
  inputClass = '',
}) {
  const listId = useId()
  const rootRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const debounced = useDebouncedValue(value, 300)

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    setLoading(true)
    setError(null)

    listTemplates({
      page: 1,
      pageSize: 12,
      status: 'APPROVED',
      search: debounced,
    })
      .then((data) => {
        if (!cancelled) setItems(data?.items ?? [])
      })
      .catch((err) => {
        if (!cancelled) {
          setItems([])
          setError(err?.response?.data?.message || err?.message || 'Failed to search')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [debounced, open])

  useEffect(() => {
    if (!open) return undefined
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const showList = open && !disabled
  const fieldClass =
    inputClass ||
    `
      h-11 w-full rounded-xl border border-secondary-300 bg-white px-3.5 text-sm
      text-foreground shadow-sm outline-none
      placeholder:text-foreground-muted
      focus:border-border-focus focus:ring-2 focus:ring-primary/25
      disabled:cursor-not-allowed disabled:opacity-60
    `

  return (
    <div ref={rootRef} className="relative">
      {selectedName && !open ? (
        <div className="flex items-stretch gap-2">
          <div
            className="
              flex min-w-0 flex-1 items-center rounded-xl border border-secondary-300
              bg-white px-3.5 py-2.5 shadow-sm
            "
          >
            <p className="truncate text-sm font-medium text-foreground">
              {selectedName}
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onClear?.()
              setOpen(true)
            }}
            className="
              shrink-0 rounded-xl border border-border-danger bg-danger-muted/40 px-3.5
              text-sm font-semibold text-danger-700 transition-colors
              hover:bg-danger-muted disabled:cursor-not-allowed disabled:opacity-55
            "
          >
            Change
          </button>
        </div>
      ) : (
        <label className="relative block min-w-0">
          <span className="sr-only">Template name</span>
          <input
            type="search"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            value={value}
            disabled={disabled}
            placeholder="Search approved templates…"
            autoComplete="off"
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onQueryChange?.(e.target.value)
              setOpen(true)
            }}
            className={fieldClass}
          />
        </label>
      )}

      <p className="mt-2 text-xs text-foreground-muted">
        {selectedName && !open
          ? 'Approved WhatsApp template for this step'
          : 'Type to search · only APPROVED drip templates'}
      </p>

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          className="
            absolute z-30 mt-1.5 max-h-56 w-full overflow-auto rounded-xl
            border border-secondary-300 bg-white py-1 shadow-lg
          "
        >
          {loading ? (
            <li className="px-3.5 py-2.5 text-sm text-foreground-muted">Searching…</li>
          ) : error ? (
            <li className="px-3.5 py-2.5 text-sm text-danger">{error}</li>
          ) : items.length === 0 ? (
            <li className="px-3.5 py-2.5 text-sm text-foreground-muted">No matches</li>
          ) : (
            items.map((tpl) => (
              <li key={tpl.id || tpl.name} role="option">
                <button
                  type="button"
                  className="
                    flex w-full flex-col gap-0.5 px-3.5 py-2.5 text-left transition-colors
                    hover:bg-primary-muted/50
                  "
                  onClick={() => {
                    onSelect?.(tpl)
                    setOpen(false)
                  }}
                >
                  <span className="truncate text-sm font-semibold text-foreground">
                    {tpl.name}
                  </span>
                  <span className="text-[11px] text-foreground-muted">
                    {[tpl.language, tpl.category, tpl.status].filter(Boolean).join(' · ')}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
