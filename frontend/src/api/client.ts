import axios from 'axios'
import { toApiError } from './problem'

/**
 * The one HTTP client for the Collabze API.
 *
 * - Base URL is `/api/v1` on the same origin: in development Vite proxies it to Spring Boot,
 *   in production Vercel rewrites it to the backend. Same-origin keeps the refresh cookie first-party.
 * - The access token lives only in memory (never localStorage, so injected scripts cannot read it
 *   from storage). Phase 2 adds silent refresh on 401.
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

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(toApiError(error)),
)
