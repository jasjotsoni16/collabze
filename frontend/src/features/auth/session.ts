import { api, setRefreshHandler, tokenStore } from '@/api/client'
import { ApiError } from '@/api/problem'
import { queryClient } from '@/lib/query-client'
import type { SessionResponse, SessionState, UserAccount } from './types'

/*
 * Session store, outside React so the HTTP client can use it too. Components read it with useSession().
 *
 * Refresh strategy:
 * - Proactively, one minute before the access token expires.
 * - On demand, when any request gets a 401 (e.g. the laptop slept through the timer).
 * - Concurrent refreshes in one tab share one request; across tabs a Web Lock makes them take turns,
 *   so the second tab sends the cookie the first tab just received instead of the rotated one.
 * - Sign-in and sign-out are announced to other tabs over a BroadcastChannel.
 */

const REFRESH_LEAD_MS = 60_000
const LOCK_NAME = 'collabze-refresh'

let state: SessionState = { status: 'loading' }
const listeners = new Set<() => void>()
let refreshTimer: ReturnType<typeof setTimeout> | undefined
let inFlight: Promise<SessionResponse | null> | null = null
/** Bumped on every sign-in and sign-out, so a refresh that started before one cannot overwrite it. */
let generation = 0

const channel: BroadcastChannel | null =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('collabze-auth')

function setState(next: SessionState) {
  state = next
  listeners.forEach((listener) => listener())
}

function scheduleRefresh(expiresAt: string) {
  clearTimeout(refreshTimer)
  const delay = new Date(expiresAt).getTime() - Date.now() - REFRESH_LEAD_MS
  refreshTimer = setTimeout(() => void refreshSession(), Math.max(delay, 5_000))
}

function clearLocalSession() {
  generation++
  clearTimeout(refreshTimer)
  tokenStore.set(null)
  queryClient.clear()
  setState({ status: 'anonymous' })
}

function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(LOCK_NAME, task)
  }
  return task()
}

async function requestRefresh(): Promise<SessionResponse | null> {
  const startedAt = generation
  try {
    const { data } = await api.post<SessionResponse>('/auth/refresh')
    // Someone signed in or out while this was in flight: their session is newer, keep it.
    if (generation !== startedAt) return state.status === 'authenticated' ? data : null
    applySession(data)
    return data
  } catch (error) {
    if (generation !== startedAt) return null
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      clearLocalSession()
      return null
    }
    throw error
  }
}

/** Stores a session returned by login, verify-email, refresh or change-password. */
function applySession(response: SessionResponse) {
  const wasSignedOut = state.status !== 'authenticated'
  tokenStore.set(response.accessToken)
  scheduleRefresh(response.expiresAt)
  setState({ status: 'authenticated', user: response.user })
  // Public pages answer differently once you are signed in (e.g. members-only idea details): refetch them.
  if (wasSignedOut) void queryClient.invalidateQueries()
}

/** Exchanges the refresh cookie for a new access token. Resolves to null when there is no valid session. */
export function refreshSession(): Promise<SessionResponse | null> {
  inFlight ??= withCrossTabLock(requestRefresh).finally(() => {
    inFlight = null
  })
  return inFlight
}

export const session = {
  getState: (): SessionState => state,

  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  /** A fresh sign-in on this tab: store it and let other tabs pick it up. */
  signIn(response: SessionResponse) {
    generation++
    applySession(response)
    channel?.postMessage('signed-in')
  },

  /** The account changed (onboarding, settings) without a new token. */
  updateUser(user: UserAccount) {
    if (state.status === 'authenticated') setState({ status: 'authenticated', user })
  },

  /** Ends the session on the server (best effort) and in every open tab. */
  async signOut() {
    try {
      await api.post('/auth/logout')
    } catch {
      // Even if the server is unreachable, this tab must forget the session.
    }
    clearLocalSession()
    channel?.postMessage('signed-out')
  },
}

/**
 * Called once at startup: restores the session from the refresh cookie, if there is one,
 * and wires the HTTP client's 401 handling to the refresh flow.
 */
export async function bootstrapSession() {
  setRefreshHandler(async () => (await refreshSession())?.accessToken ?? null)
  channel?.addEventListener('message', (event: MessageEvent<string>) => {
    if (event.data === 'signed-out' && state.status === 'authenticated') clearLocalSession()
    if (event.data === 'signed-in' && state.status !== 'authenticated') void refreshSession()
  })
  try {
    await refreshSession()
  } catch {
    // Network or server error: start signed out; the user can retry by signing in.
    if (state.status === 'loading') setState({ status: 'anonymous' })
  }
}
