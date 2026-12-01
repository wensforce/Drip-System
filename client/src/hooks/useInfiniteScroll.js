import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Generic infinite scroll over a paginated fetch.
 *
 * @param {object} options
 * @param {(page: number) => Promise<{ items?: any[], page?: number, totalPages?: number, total?: number }>} options.fetchPage
 * @param {any[]} [options.deps=[]] — when these change, list resets to page 1
 * @param {boolean} [options.enabled=true]
 * @param {string} [options.rootMargin='280px']
 */
export function useInfiniteScroll({
  fetchPage,
  deps = [],
  enabled = true,
  rootMargin = '280px',
}) {
  const [items, setItems] = useState([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [isFetchingMore, setIsFetchingMore] = useState(false)
  const [error, setError] = useState(null)

  const fetchPageRef = useRef(fetchPage)
  const requestIdRef = useRef(0)
  const sentinelRef = useRef(null)
  const loadingRef = useRef(false)

  useEffect(() => {
    fetchPageRef.current = fetchPage
  }, [fetchPage])

  const hasMore = page < totalPages

  const loadPage = useCallback(async (nextPage, { replace } = {}) => {
    if (!enabled) return
    // Allow replace (filter reset) to supersede an in-flight request.
    if (loadingRef.current && !replace) return

    const requestId = ++requestIdRef.current
    loadingRef.current = true
    setError(null)

    if (replace) {
      setIsInitialLoading(true)
      setIsFetchingMore(false)
    } else {
      setIsFetchingMore(true)
    }

    try {
      const data = await fetchPageRef.current(nextPage)
      if (requestId !== requestIdRef.current) return

      const nextItems = Array.isArray(data?.items) ? data.items : []
      setItems((prev) => (replace ? nextItems : [...prev, ...nextItems]))
      setPage(data?.page ?? nextPage)
      setTotal(data?.total ?? nextItems.length)
      setTotalPages(Math.max(1, data?.totalPages ?? 1))
    } catch (err) {
      if (requestId !== requestIdRef.current) return
      setError(err)
      if (replace) {
        setItems([])
        setPage(1)
        setTotal(0)
        setTotalPages(1)
      }
    } finally {
      if (requestId === requestIdRef.current) {
        loadingRef.current = false
        setIsInitialLoading(false)
        setIsFetchingMore(false)
      }
    }
  }, [enabled])

  // Reset + fetch first page when deps change
  useEffect(() => {
    if (!enabled) {
      setItems([])
      setPage(1)
      setTotal(0)
      setTotalPages(1)
      setIsInitialLoading(false)
      setError(null)
      return
    }

    setItems([])
    setPage(1)
    setTotal(0)
    setTotalPages(1)
    loadPage(1, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps provided by caller
  }, [enabled, loadPage, ...deps])

  // Observe sentinel for next page
  useEffect(() => {
    if (!enabled || !hasMore || isInitialLoading || error) return

    const node = sentinelRef.current
    if (!node) return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry?.isIntersecting || loadingRef.current) return
        loadPage(page + 1, { replace: false })
      },
      { root: null, rootMargin, threshold: 0 },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [
    enabled,
    hasMore,
    isInitialLoading,
    error,
    page,
    rootMargin,
    loadPage,
    items.length,
  ])

  const retry = useCallback(() => {
    if (items.length === 0) {
      loadPage(1, { replace: true })
    } else {
      loadPage(page + 1, { replace: false })
    }
  }, [items.length, loadPage, page])

  return {
    items,
    total,
    page,
    totalPages,
    hasMore,
    isInitialLoading,
    isFetchingMore,
    error,
    sentinelRef,
    retry,
  }
}
