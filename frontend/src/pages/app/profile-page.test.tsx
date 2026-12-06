import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import type { UserAccount } from '@/features/auth/types'
import type { Profile } from '@/features/profile/types'
import { queryClient } from '@/lib/query-client'
import { mockApi } from '@/test/mock-api'
import ProfilePage from './profile-page'

const me: UserAccount = {
  id: 'me-1',
  email: 'riya@example.com',
  username: 'riya',
  displayName: 'Riya Sharma',
  avatarUrl: null,
  timezone: 'Asia/Kolkata',
  hoursPerWeek: 6,
  emailVerified: true,
  onboarded: true,
}

const arjun: Profile = {
  id: 'arjun-1',
  username: 'arjun',
  displayName: 'Arjun Rao',
  bio: 'Backend developer learning design.',
  avatarUrl: null,
  githubUrl: 'https://github.com/arjun',
  portfolioUrl: null,
  timezone: 'Europe/Berlin',
  hoursPerWeek: 8,
  skills: [
    { id: 's1', name: 'Spring Boot', slug: 'spring-boot', category: 'BACKEND', level: 'ADVANCED' },
    { id: 's2', name: 'Figma', slug: 'figma', category: 'DESIGN', level: 'BEGINNER' },
  ],
  memberSince: '2026-11-15T10:00:00Z',
}

function renderAt(path: string) {
  const router = createMemoryRouter([{ path: '/app/profile/:username', element: <ProfilePage /> }], {
    initialEntries: [path],
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('ProfilePage', () => {
  let restore = () => {}
  beforeEach(() => {
    queryClient.clear()
    session.signIn({ accessToken: 't', expiresAt: new Date(Date.now() + 900_000).toISOString(), user: me })
  })
  afterEach(async () => {
    restore = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) }).restore
    await session.signOut()
    restore()
  })

  it("shows another member's profile with skills grouped by level and safe external links", async () => {
    restore = mockApi({ 'GET /users/arjun': () => ({ status: 200, data: arjun }) }).restore
    renderAt('/app/profile/arjun')

    expect(await screen.findByRole('heading', { level: 1, name: 'Arjun Rao' })).toBeInTheDocument()
    expect(screen.getByText(/@arjun · joined November 2026/)).toBeInTheDocument()
    expect(screen.getByText('Strong').closest('div')).toHaveTextContent('Spring Boot')
    expect(screen.getByText('Learning').closest('div')).toHaveTextContent('Figma')
    expect(screen.getByRole('link', { name: /GitHub/ })).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc')
    expect(screen.queryByRole('link', { name: /Edit profile/ })).not.toBeInTheDocument()
  })

  it('offers editing on your own profile and prompts for missing parts', async () => {
    restore = mockApi({
      'GET /users/riya': () => ({
        status: 200,
        data: { ...arjun, id: me.id, username: 'riya', displayName: 'Riya Sharma', bio: null, skills: [], githubUrl: null },
      }),
    }).restore
    renderAt('/app/profile/riya')

    expect(await screen.findByRole('link', { name: /Edit profile/ })).toHaveAttribute('href', '/app/settings#profile')
    expect(screen.getByRole('link', { name: 'Add skills' })).toHaveAttribute('href', '/app/settings#skills')
    expect(screen.getByText(/No bio yet/)).toBeInTheDocument()
  })

  it('explains an unknown username', async () => {
    restore = mockApi({
      'GET /users/ghost': () => ({ status: 404, data: { title: 'Not found', status: 404, detail: 'No member.' } }),
    }).restore
    renderAt('/app/profile/ghost')

    expect(await screen.findByText('No member called @ghost')).toBeInTheDocument()
  })
})
