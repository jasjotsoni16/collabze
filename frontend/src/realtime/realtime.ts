import { Client, type StompSubscription } from '@stomp/stompjs'
import { tokenStore } from '@/api/client'
import { refreshSession, session } from '@/features/auth/session'

/*
 * One STOMP connection per signed-in tab, shared by every component.
 *
 * - Components subscribe by destination; several listeners on one destination share one STOMP subscription, and
 *   all of them are restored after a reconnect.
 * - The access token goes in the CONNECT frame. When the server refuses it (expired), the session is refreshed and
 *   the next reconnect attempt carries the new token.
 * - Nothing is sent over the socket: writes go through REST. After a reconnect, `onReconnect` listeners refetch
 *   what they may have missed.
 */

export type RealtimeStatus = 'off' | 'connecting' | 'connected' | 'reconnecting'
type Handler = (body: unknown) => void

const RECONNECT_DELAY_MS = 3_000
const HEARTBEAT_MS = 20_000

let client: Client | null = null
let status: RealtimeStatus = 'off'
let hasConnected = false
const statusListeners = new Set<() => void>()
const reconnectListeners = new Set<() => void>()
const handlers = new Map<string, Set<Handler>>()
const stompSubscriptions = new Map<string, StompSubscription>()

function setStatus(next: RealtimeStatus) {
  if (status === next) return
  status = next
  statusListeners.forEach((listener) => listener())
}

/** Same origin by default (Vite proxies /ws in development); `VITE_WS_URL` points elsewhere in production. */
function brokerUrl(): string {
  const configured: string | undefined = import.meta.env.VITE_WS_URL
  if (configured) return configured
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${scheme}://${window.location.host}/ws`
}

function listen(destination: string) {
  if (!client?.connected || stompSubscriptions.has(destination)) return
  const subscription = client.subscribe(destination, (message) => {
    let body: unknown
    try {
      body = JSON.parse(message.body)
    } catch {
      return
    }
    handlers.get(destination)?.forEach((handler) => handler(body))
  })
  stompSubscriptions.set(destination, subscription)
}

export const realtime = {
  start() {
    if (client) return
    hasConnected = false
    client = new Client({
      brokerURL: brokerUrl(),
      reconnectDelay: RECONNECT_DELAY_MS,
      heartbeatIncoming: HEARTBEAT_MS,
      heartbeatOutgoing: HEARTBEAT_MS,
      beforeConnect: async (stomp) => {
        const token = tokenStore.get() ?? (await refreshSession().catch(() => null))?.accessToken ?? null
        stomp.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {}
      },
      onConnect: () => {
        stompSubscriptions.clear()
        handlers.forEach((_, destination) => listen(destination))
        setStatus('connected')
        if (hasConnected) reconnectListeners.forEach((listener) => listener())
        hasConnected = true
      },
      // Usually an expired token: get a fresh one before the next attempt.
      onStompError: () => void refreshSession().catch(() => null),
      onWebSocketClose: () => {
        stompSubscriptions.clear()
        if (client) setStatus(hasConnected ? 'reconnecting' : 'connecting')
      },
    })
    setStatus('connecting')
    client.activate()
  },

  stop() {
    const closing = client
    client = null
    stompSubscriptions.clear()
    setStatus('off')
    void closing?.deactivate()
  },

  /** Listens to a destination until the returned function is called. */
  subscribe(destination: string, handler: Handler): () => void {
    let set = handlers.get(destination)
    if (!set) {
      set = new Set()
      handlers.set(destination, set)
    }
    set.add(handler)
    listen(destination)
    return () => {
      const current = handlers.get(destination)
      current?.delete(handler)
      if (current && current.size === 0) {
        handlers.delete(destination)
        const subscription = stompSubscriptions.get(destination)
        stompSubscriptions.delete(destination)
        if (client?.connected) subscription?.unsubscribe()
      }
    }
  },

  /** Called after the connection comes back, so lists can refetch what they missed. */
  onReconnect(listener: () => void): () => void {
    reconnectListeners.add(listener)
    return () => reconnectListeners.delete(listener)
  },

  getStatus: (): RealtimeStatus => status,

  subscribeStatus(listener: () => void): () => void {
    statusListeners.add(listener)
    return () => statusListeners.delete(listener)
  },
}

/** Connects while someone is signed in, and disconnects when they sign out. Called once at startup. */
export function bindRealtimeToSession() {
  const sync = () => {
    if (session.getState().status === 'authenticated') realtime.start()
    else realtime.stop()
  }
  session.subscribe(sync)
  sync()
}
