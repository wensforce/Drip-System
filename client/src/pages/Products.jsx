import { useCallback, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getApiErrorMessages } from '../api/drips'
import {
  createProduct,
  deleteProduct,
  listProducts,
  updateProduct,
} from '../api/products'
import { useAuth } from '../auth/AuthContext'
import ConfirmModal from '../components/ConfirmModal'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'

const inputClass = `
  h-10 w-full rounded-xl border border-white/70 bg-white/55 px-3.5 text-sm
  text-foreground shadow-[inset_0_1px_0_rgb(255_255_255_/_0.9)] outline-none
  placeholder:text-foreground-muted
  focus:bg-white/75 focus:ring-2 focus:ring-primary/20
`

const emptyForm = () => ({ name: '', description: '' })

const Products = () => {
  const { user } = useAuth()
  const isAdmin = user?.role?.toLowerCase() === 'admin'

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 350)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const fetchPage = useCallback(
    (page) =>
      listProducts({
        page,
        search: debouncedSearch,
      }),
    [debouncedSearch, reloadKey],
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
    deps: [debouncedSearch, reloadKey],
  })

  const errorMessages = error ? getApiErrorMessages(error) : []

  const resetForm = () => {
    setForm(emptyForm())
    setEditingId(null)
    setFormError(null)
  }

  const startEdit = (product) => {
    setEditingId(product.id)
    setForm({
      name: product.name ?? '',
      description: product.description ?? '',
    })
    setFormError(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) {
      setFormError(['Name is required'])
      return
    }

    setSaving(true)
    setFormError(null)
    try {
      const payload = {
        name,
        description: form.description.trim() || null,
      }
      if (editingId) {
        await updateProduct(editingId, payload)
      } else {
        await createProduct(payload)
      }
      resetForm()
      setReloadKey((k) => k + 1)
    } catch (err) {
      setFormError(getApiErrorMessages(err))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm?.id) return
    setActionError(null)
    try {
      await deleteProduct(confirm.id)
      setConfirm(null)
      if (editingId === confirm.id) resetForm()
      setReloadKey((k) => k + 1)
    } catch (err) {
      setActionError(getApiErrorMessages(err))
      setConfirm(null)
    }
  }

  if (!isAdmin) {
    return <Navigate to="/drips" replace />
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Products
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Admin list used for the product dropdown on campaign create.
        </p>
      </header>

      <section className="liquid-glass rounded-[1.5rem] p-5 sm:p-6">
        <h2 className="font-display text-base font-semibold text-foreground">
          {editingId ? 'Edit product' : 'Add product'}
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-foreground">
              Name
            </span>
            <input
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="e.g. Force CRM"
              disabled={saving}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-foreground">
              Description
              <span className="ml-1 font-normal text-foreground-muted">
                (optional)
              </span>
            </span>
            <input
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Short note"
              disabled={saving}
              className={inputClass}
            />
          </label>

          {formError ? (
            <ul className="rounded-xl border border-border-danger bg-danger-muted/40 px-3 py-2 text-sm text-danger-700">
              {formError.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="
                inline-flex h-10 items-center justify-center rounded-full
                bg-primary px-5 text-sm font-semibold text-on-primary
                shadow-[0_8px_24px_rgb(249_115_22_/_0.35)]
                transition-colors hover:bg-primary-hover disabled:opacity-60
              "
            >
              {saving
                ? 'Saving…'
                : editingId
                  ? 'Save changes'
                  : 'Create product'}
            </button>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-foreground-muted hover:text-foreground"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </section>

      {actionError ? (
        <div className="rounded-2xl border border-border-danger bg-danger-muted/40 px-4 py-3 text-sm text-danger-700">
          {actionError[0]}
        </div>
      ) : null}

      <div className="liquid-glass rounded-[1.5rem] p-2 sm:p-2.5">
        <label className="relative block">
          <span className="sr-only">Search</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-foreground-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products"
            className={`${inputClass} pl-10`}
          />
        </label>
      </div>

      <p className="text-sm text-foreground-muted">
        {isInitialLoading
          ? 'Loading products…'
          : `${total} product${total === 1 ? '' : 's'}`}
      </p>

      {isInitialLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="liquid-glass h-20 animate-pulse rounded-[1.25rem]"
              aria-hidden
            />
          ))}
        </div>
      ) : error && items.length === 0 ? (
        <div className="liquid-glass rounded-[1.5rem] px-6 py-14 text-center">
          <p className="text-sm text-danger">
            {errorMessages[0] || 'Failed to load products.'}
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
          No products yet. Create one above.
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {items.map((product) => (
              <li
                key={product.id}
                className="liquid-glass flex flex-col gap-3 rounded-[1.25rem] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    {product.name}
                  </p>
                  {product.description ? (
                    <p className="mt-0.5 truncate text-sm text-foreground-muted">
                      {product.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(product)}
                    className="rounded-full px-3 py-1.5 text-sm font-semibold text-foreground-secondary hover:bg-white/50 hover:text-foreground"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirm({
                        id: product.id,
                        title: 'Delete product',
                        description: `Delete “${product.name}”? Campaigns must not be linked to it.`,
                      })
                    }
                    className="rounded-full px-3 py-1.5 text-sm font-semibold text-danger-700 hover:bg-danger-muted/60"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div
            ref={sentinelRef}
            className="flex min-h-10 items-center justify-center py-2"
          >
            {isFetchingMore ? (
              <p className="text-sm text-foreground-muted">Loading more…</p>
            ) : hasMore ? (
              <span className="sr-only">Scroll for more</span>
            ) : null}
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(confirm)}
        title={confirm?.title}
        description={confirm?.description}
        confirmLabel="Delete"
        tone="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirm(null)}
      />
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
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

export default Products
