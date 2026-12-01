import axios from 'axios'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '../auth/tokenStore'

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

/** Shared client for authenticated API calls. */
const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

/** Bare client for refresh/login — avoids interceptor recursion. */
const refreshClient = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let isRefreshing = false
let pendingQueue = []

const flushQueue = (error, token = null) => {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else resolve(token)
  })
  pendingQueue = []
}

const isAuthEndpoint = (url = '') =>
  /\/auth\/(login|register|refresh|logout)(?:\?|$)/.test(url)

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const status = error.response?.status

    if (
      status !== 401 ||
      !original ||
      original._retry ||
      isAuthEndpoint(original.url)
    ) {
      return Promise.reject(error)
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        pendingQueue.push({ resolve, reject })
      }).then((token) => {
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      })
    }

    original._retry = true
    isRefreshing = true

    try {
      const body = {}
      const storedRefresh = getRefreshToken()
      if (storedRefresh) body.refreshToken = storedRefresh

      const { data } = await refreshClient.post('/auth/refresh', body)
      const payload = data?.data

      setTokens({
        accessToken: payload?.accessToken,
        refreshToken: payload?.refreshToken,
      })

      flushQueue(null, payload?.accessToken)
      original.headers.Authorization = `Bearer ${payload?.accessToken}`
      return api(original)
    } catch (refreshError) {
      flushQueue(refreshError, null)
      clearTokens()
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.assign('/login')
      }
      return Promise.reject(refreshError)
    } finally {
      isRefreshing = false
    }
  },
)

export default api
export { refreshClient }
