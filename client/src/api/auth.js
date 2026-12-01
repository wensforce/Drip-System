import api, { refreshClient } from './client'
import { clearTokens, getRefreshToken, setTokens } from '../auth/tokenStore'

const applySession = (payload) => {
  setTokens({
    accessToken: payload?.accessToken,
    refreshToken: payload?.refreshToken,
  })
  return payload
}

export const login = async ({ email, password }) => {
  const { data } = await refreshClient.post('/auth/login', { email, password })
  return applySession(data?.data)
}

export const refreshSession = async () => {
  const body = {}
  const storedRefresh = getRefreshToken()
  if (storedRefresh) body.refreshToken = storedRefresh

  const { data } = await refreshClient.post('/auth/refresh', body)
  return applySession(data?.data)
}

export const fetchMe = async () => {
  const { data } = await api.get('/auth/me')
  return data?.data
}

export const logout = async () => {
  const body = {}
  const storedRefresh = getRefreshToken()
  if (storedRefresh) body.refreshToken = storedRefresh

  try {
    await refreshClient.post('/auth/logout', body)
  } finally {
    clearTokens()
  }
}
