import { useEffect, useRef, useSyncExternalStore } from 'react'
import { realtime } from './realtime'

/** Calls `handler` for every message on `destination` while mounted; null pauses. */
export function useRealtime<T>(destination: string | null, handler: (body: T) => void) {
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })
  useEffect(() => {
    if (!destination) return
    return realtime.subscribe(destination, (body) => latest.current(body as T))
  }, [destination])
}

/** Runs `listener` each time the connection comes back after a drop. */
export function useOnReconnect(listener: () => void) {
  const latest = useRef(listener)
  useEffect(() => {
    latest.current = listener
  })
  useEffect(() => realtime.onReconnect(() => latest.current()), [])
}

export function useRealtimeStatus() {
  return useSyncExternalStore(realtime.subscribeStatus, realtime.getStatus)
}
