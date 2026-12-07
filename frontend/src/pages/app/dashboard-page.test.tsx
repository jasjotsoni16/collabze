import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import { queryClient } from '@/lib/query-client'
import { arjun, ideaSummary, sentApplication, sessionFor } from '@/test/fixtures'
import { mockApi } from '@/test/mock-api'
import DashboardPage from './dashboard-page'

const profile = {
  id: arjun.id,
  username: arjun.username,
  displayName: arjun.displayName,
  bio: 'Backend developer.',
  avatarUrl: null,
  githubUrl: null,
  portfolioUrl: null,
  timezone: 'Europe/Berlin',
  hoursPerWeek: 8,
  skills: [{ id: 'sk-spring', name: 'Spring Boot', slug: 'spring-boot', category: 'BACKEND', level: 'ADVANCED' }],
  memberSince: '2026-11-15T10:00:00Z',
}

describe('DashboardPage', () => {
  let restore = () => {}
  beforeEach(() => queryClient.clear())
  afterEach(async () => {
    cleanup()
    restore()
    const signOut = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) })
    await session.signOut()
    signOut.restore()
  })

  it('brings answers owed, teams, applications and matching ideas together', async () => {
    session.signIn(sessionFor(arjun))
    const api = mockApi({
      'GET /me/inbox': () => ({ status: 200, data: [{ ideaId: 'idea-9', ideaTitle: 'Habit tracker', pending: 2 }] }),
      'GET /me/teams': () => ({ status: 200, data: [] }),
      'GET /me/applications': () => ({ status: 200, data: [sentApplication()] }),
      'GET /me/profile': () => ({ status: 200, data: profile }),
      'GET /ideas': () => ({
        status: 200,
        data: {
          items: [
            ideaSummary(),
            ideaSummary({ id: 'mine', title: 'My own idea', owner: { ...ideaSummary().owner, id: arjun.id } }),
          ],
          page: 0,
          size: 12,
          totalItems: 2,
          totalPages: 1,
        },
      }),
    })
    restore = api.restore
    const router = createMemoryRouter([{ path: '/app', element: <DashboardPage now={new Date('2026-12-07T09:00:00Z')} /> }], {
      initialEntries: ['/app'],
    })
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('link', { name: /Habit tracker · 2 applications/ })).toHaveAttribute(
      'href',
      '/ideas/idea-9',
    )
    expect(await screen.findByText(/No team yet/)).toBeInTheDocument()
    const applications = screen.getByRole('region', { name: 'My applications' })
    expect(within(applications).getByText('Pending')).toBeInTheDocument()

    const recommended = screen.getByRole('region', { name: 'Ideas that need your skills' })
    expect(await within(recommended).findByRole('link', { name: 'Lecture Lens' })).toBeInTheDocument()
    expect(within(recommended).queryByText('My own idea')).not.toBeInTheDocument()
    const search = api.calls.find((call) => call.url === '/ideas')!
    expect((search.params as URLSearchParams).getAll('skill')).toEqual(['spring-boot'])
    expect(api.calls.filter((call) => call.url === '/ideas')).toHaveLength(1)
  })

  it('asks for skills instead of searching when the profile has none', async () => {
    session.signIn(sessionFor(arjun))
    const api = mockApi({
      'GET /me/inbox': () => ({ status: 200, data: [] }),
      'GET /me/teams': () => ({ status: 200, data: [] }),
      'GET /me/applications': () => ({ status: 200, data: [] }),
      'GET /me/profile': () => ({ status: 200, data: { ...profile, skills: [] } }),
    })
    restore = api.restore
    const router = createMemoryRouter([{ path: '/app', element: <DashboardPage /> }], { initialEntries: ['/app'] })
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('link', { name: 'Add skills' })).toHaveAttribute('href', '/app/settings#skills')
    expect(screen.queryByRole('region', { name: 'Waiting for your answer' })).not.toBeInTheDocument()
    expect(api.calls.some((call) => call.url === '/ideas')).toBe(false)
  })
})
