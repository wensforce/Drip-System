import api from './client'

export const listDrips = async ({
  page = 1,
  status,
  search,
  product,
  leadStatus,
} = {}) => {
  const params = { page }
  if (status) params.status = status
  if (search?.trim()) params.search = search.trim()
  if (product?.trim()) params.product = product.trim()
  if (leadStatus?.trim()) params.leadStatus = leadStatus.trim()

  const { data } = await api.get('/drips', { params })
  return data?.data
}

export const getDrip = async (id) => {
  const { data } = await api.get(`/drips/${id}`)
  return data?.data
}

export const createDrip = async (payload) => {
  const { data } = await api.post('/drips', payload)
  return data?.data
}

export const updateDrip = async (id, payload) => {
  const { data } = await api.put(`/drips/${id}`, payload)
  return data?.data
}

export const deleteDrip = async (id) => {
  await api.delete(`/drips/${id}`)
}

export const approveDrip = async (id) => {
  const { data } = await api.post(`/drips/${id}/approve`)
  return data?.data
}

export const rejectDrip = async (id) => {
  const { data } = await api.post(`/drips/${id}/reject`)
  return data?.data
}

export const disableDrip = async (id) => {
  const { data } = await api.post(`/drips/${id}/disable`)
  return data?.data
}

export const enableDrip = async (id) => {
  const { data } = await api.post(`/drips/${id}/enable`)
  return data?.data
}

export const getApiErrorMessages = (err) => {
  const data = err?.response?.data
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors
      .map((item) => item.message)
      .filter(Boolean)
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return [data.message]
  }
  if (err?.code === 'ERR_NETWORK') {
    return ['Unable to reach the server. Check your connection and try again.']
  }
  return ['Something went wrong. Please try again.']
}
