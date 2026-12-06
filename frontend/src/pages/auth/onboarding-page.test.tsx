import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import type { UserAccount } from '@/features/auth/types'
import type { Profile } from '@/features/profile/types'
import type { Skill } from '@/features/skills/types'
import { queryClient } from '@/lib/query-client'
import { mockApi } from '@/test/mock-api'
import OnboardingPage from './onboarding-page'

const user: UserAccount = {
  id: 'u1',
  email: 'riya@example.com',
  username: 'riya',
  displayName: 'Riya Sharma',
  avatarUrl: null,
  timezone: null,
  hoursPerWeek: null,
  emailVerified: true,
  onboarded: false,
}

const skills: Skill[] = [
  { id: 'react', name: 'React', slug: 'react', category: 'FRONTEND' },
  { id: 'figma', name: 'Figma', slug: 'figma', category: 'DESIGN' },
]

const profile: Profile = {
  id: 'u1',
  username: 'riya',
  displayName: 'Riya Sharma',
  bio: null,
  avatarUrl: null,
  githubUrl: null,
  portfolioUrl: null,
  timezone: null,
  hoursPerWeek: null,
  skills: [],
  memberSince: '2026-12-01T10:00:00Z',
}

function renderOnboarding() {
  const router = createMemoryRouter(
    [
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/app', element: <p>app home</p> },
    ],
    { initialEntries: ['/onboarding'] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('OnboardingPage', () => {
  let restore = () => {}
  beforeEach(() => {
    queryClient.clear()
    session.signIn({ accessToken: 't', expiresAt: new Date(Date.now() + 900_000).toISOString(), user })
  })
  afterEach(async () => {
    restore = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) }).restore
    await session.signOut()
    restore()
  })

  it('asks for skills, then availability, then opens the app', async () => {
    const mock = mockApi({
      'GET /skills': () => ({ status: 200, data: skills }),
      'GET /me/profile': () => ({ status: 200, data: profile }),
      'PUT /me/skills': () => ({
        status: 200,
        data: { ...profile, skills: [{ ...skills[0], level: 'INTERMEDIATE' }] },
      }),
      'PUT /me/onboarding': (config) => ({
        status: 200,
        data: { ...user, ...JSON.parse(config.data as string), onboarded: true },
      }),
    })
    restore = mock.restore
    renderOnboarding()
    const actor = userEvent.setup()

    // Step 1 needs at least one skill.
    await actor.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pick at least one skill')

    await actor.click(screen.getByRole('button', { name: 'React' }))
    await actor.click(screen.getByRole('button', { name: 'Continue' }))

    // Step 2: availability.
    expect(await screen.findByRole('heading', { name: 'Your time' })).toBeInTheDocument()
    await actor.click(screen.getByRole('button', { name: 'Finish' }))

    expect(await screen.findByText('app home')).toBeInTheDocument()
    const skillsCall = mock.calls.find((call) => call.url === '/me/skills')
    expect(JSON.parse(skillsCall?.data as string)).toEqual({ skills: [{ skillId: 'react', level: 'INTERMEDIATE' }] })
  })
})
