import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi } from '@/test/mock-api'
import { refreshSession, session } from './session'
import type { SessionResponse, UserAccount } from './types'

const account = (username: string): UserAccount => ({
  id: username,
  email: `${username}@example.com`,
  username,
  displayName: username,
  avatarUrl: null,
  timezone: 'Asia/Kolkata',
  hoursPerWeek: 6,
  emailVerified: true,
  onboarded: true,
})

const sessionFor = (username: string): SessionResponse => ({
  accessToken: `token-${username}`,
  expiresAt: new Date(Date.now() + 900_000).toISOString(),
  user: account(username),
})

describe('session', () => {
  let restore = () => {}
  afterEach(async () => {
    restore = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) }).restore
    await session.signOut()
    restore()
  })

  it('keeps a sign-in that happened while an older refresh was still in flight', async () => {
    let finishRefresh: (() => void) | null = null
    restore = mockApi({
      'POST /auth/refresh': () =>
        new Promise((resolve) => {
          finishRefresh = () => resolve({ status: 200, data: sessionFor('old') })
        }),
    }).restore

    const refreshing = refreshSession()
    await vi.waitFor(() => expect(finishRefresh).not.toBeNull())
    session.signIn(sessionFor('new'))
    finishRefresh!()
    await refreshing

    const state = session.getState()
    expect(state.status === 'authenticated' && state.user.username).toBe('new')
  })
})
