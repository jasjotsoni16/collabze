import { useSyncExternalStore } from 'react'
import { session } from './session'
import type { UserAccount } from './types'

/** Current session state; re-renders on sign-in, sign-out and account updates. */
export function useSession() {
  return useSyncExternalStore(session.subscribe, session.getState)
}

/** The signed-in user. Only for components rendered behind RequireAuth. */
export function useCurrentUser(): UserAccount {
  const state = useSession()
  if (state.status !== 'authenticated') {
    throw new Error('useCurrentUser() used outside an authenticated route')
  }
  return state.user
}
