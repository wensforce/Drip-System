import api from './client'

export const listProducts = async ({ page = 1, search } = {}) => {
  const params = { page }
  if (search?.trim()) params.search = search.trim()

  const { data } = await api.get('/products', { params })
  return data?.data
}

export const getProduct = async (id) => {
  const { data } = await api.get(`/products/${id}`)
  return data?.data
}

export const createProduct = async (payload) => {
  const { data } = await api.post('/products', payload)
  return data?.data
}

export const updateProduct = async (id, payload) => {
  const { data } = await api.put(`/products/${id}`, payload)
  return data?.data
}

export const deleteProduct = async (id) => {
  await api.delete(`/products/${id}`)
}
