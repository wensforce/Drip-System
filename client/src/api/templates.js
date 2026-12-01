import api from './client'

/**
 * Resolve DoubleTick templates by exact name.
 * @param {string[]} names
 * @param {{ language?: string, status?: string }} [options]
 * @returns {Promise<Record<string, object | null>>}
 */
export const resolveTemplates = async (names, options = {}) => {
  const unique = [...new Set((names ?? []).map((n) => String(n || '').trim()).filter(Boolean))]
  if (unique.length === 0) return {}

  const { data } = await api.post('/templates/resolve', {
    names: unique,
    ...(options.language ? { language: options.language } : {}),
    ...(options.status ? { status: options.status } : {}),
  })

  return data?.data?.templates ?? {}
}
