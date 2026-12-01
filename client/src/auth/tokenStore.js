/** In-memory access token — never persisted to localStorage/sessionStorage. */
let accessToken = null

/** In-memory refresh fallback when the httpOnly cookie is unavailable. */
let refreshToken = null

export const getAccessToken = () => accessToken

export const setAccessToken = (token) => {
  accessToken = token ?? null
}

export const getRefreshToken = () => refreshToken

export const setRefreshToken = (token) => {
  refreshToken = token ?? null
}

export const setTokens = ({ accessToken: access, refreshToken: refresh } = {}) => {
  setAccessToken(access)
  setRefreshToken(refresh)
}

export const clearTokens = () => {
  accessToken = null
  refreshToken = null
}
