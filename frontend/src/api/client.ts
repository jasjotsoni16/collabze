import axios, { type InternalAxiosRequestConfig } from 'axios'
import { toApiError } from './problem'

/**
 * The one HTTP client for the Collabze API.
 *
 * - Base URL is `/api/v1` on the same origin: in development Vite proxies it to Spring Boot,
 *   in production Vercel rewrites it to the backend. Same-origin keeps the refresh cookie first-party.
 * - The access token lives only in memory (never localStorage, so injected scripts cannot read it
 *   from storage). A 401 triggers one silent refresh through the cookie, then the request is retried.
 * - Every failure is normalised to `ApiError` (ProblemDetail), so screens handle one error shape.
 */
export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL ?? ''}/api/v1`,
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

let accessToken: string | null = null

export const tokenStore = {
  get: () => accessToken,
  set: (token: string | null) => {
    accessToken = token
  },
}

/**
 * Called on a 401 to get a fresh access token (or null when the session is over).
 * Registered by the auth feature, which owns the refresh flow; the client only knows when to ask.
 */
type RefreshHandler = () => Promise<string | null>
let refreshHandler: RefreshHandler | null = null

export function setRefreshHandler(handler: RefreshHandler | null) {
  refreshHandler = handler
}

/** Auth endpoints that work from the cookie or a form, never from the bearer token. */
export function isPublicAuthPath(url: string | undefined): boolean {
  return !!url && url.startsWith('/auth/') && !url.startsWith('/auth/change-password')
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token && !isPublicAuthPath(config.url)) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401 && error.config) {
      const config = error.config as RetriableConfig
      if (!config._retried && !isPublicAuthPath(config.url) && refreshHandler) {
        config._retried = true
        const token = await refreshHandler()
        if (token) return api(config)
      }
    }
    return Promise.reject(toApiError(error))
  },
)
