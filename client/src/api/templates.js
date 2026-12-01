import api from './client'

/**
 * List drip-prefixed WhatsApp templates (paginated).
 * @param {{ page?: number, pageSize?: number, status?: string, search?: string, language?: string }} [options]
 */
export const listTemplates = async ({
  page = 1,
  pageSize = 20,
  status,
  search,
  language,
} = {}) => {
  const params = { page, pageSize }
  if (status) params.status = status
  if (search?.trim()) params.search = search.trim()
  if (language) params.language = language

  const { data } = await api.get('/templates', { params })
  return data?.data
}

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

/**
 * Register a new WhatsApp template on DoubleTick (starts as PENDING).
 * Name must start with `drip_` and use lowercase letters, numbers, underscores.
 *
 * @param {{
 *   name: string,
 *   language: string,
 *   category: 'MARKETING' | 'UTILITY',
 *   components: object,
 *   wabaNumbers?: string[],
 *   allowCategoryUpdate?: boolean,
 * }} payload
 * @see https://docs.doubletick.io/reference/create-template
 */
export const createTemplate = async (payload) => {
  const { data } = await api.post('/templates', payload)
  return data?.data
}
