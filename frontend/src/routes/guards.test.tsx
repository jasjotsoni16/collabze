import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import type { UserAccount } from '@/features/auth/types'
import { mockApi } from '@/test/mock-api'
import { GuestOnly, RequireAuth } from './guards'

const user: UserAccount = {
  id: '0190a1b2-0000-7000-8000-000000000001',
  email: 'riya@example.com',
  username: 'riya',
  displayName: 'Riya Sharma',
  avatarUrl: null,
  timezone: 'Asia/Kolkata',
  hoursPerWeek: 6,
  emailVerified: true,
  onboarded: true,
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { element: <GuestOnly />, children: [{ path: '/login', element: <p>login page</p> }] },
      { element: <RequireAuth allowNotOnboarded />, children: [{ path: '/onboarding', element: <p>onboarding</p> }] },
      { path: '/app', element: <RequireAuth />, children: [{ path: 'settings', element: <p>settings</p> }] },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('route guards', () => {
  let restore = () => {}
  beforeEach(() => {
    restore = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) }).restore
  })
  afterEach(async () => {
    await session.signOut()
    restore()
  })

  it('sends signed-out visitors to login with the page they wanted', async () => {
    await session.signOut()
    const router = renderAt('/app/settings')

    expect(await screen.findByText('login page')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?next=%2Fapp%2Fsettings')
  })

  it('sends accounts that have not finished onboarding to onboarding', async () => {
    session.signIn({ accessToken: 't', expiresAt: new Date(Date.now() + 900_000).toISOString(), user: { ...user, onboarded: false } })
    renderAt('/app/settings')

    expect(await screen.findByText('onboarding')).toBeInTheDocument()
  })

  it('lets onboarded users in, and keeps them away from the login page', async () => {
    session.signIn({ accessToken: 't', expiresAt: new Date(Date.now() + 900_000).toISOString(), user })
    renderAt('/app/settings')
    expect(await screen.findByText('settings')).toBeInTheDocument()
  })

  it('redirects a signed-in visitor from login to the requested page', async () => {
    session.signIn({ accessToken: 't', expiresAt: new Date(Date.now() + 900_000).toISOString(), user })
    renderAt('/login?next=%2Fapp%2Fsettings')
    expect(await screen.findByText('settings')).toBeInTheDocument()
  })
})
