import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import { queryClient } from '@/lib/query-client'
import { arjun, riya, sessionFor, teamDetail } from '@/test/fixtures'
import { mockApi } from '@/test/mock-api'
import TeamPage from './team-page'

function renderTeam() {
  const router = createMemoryRouter(
    [
      { path: '/app/teams/:id', element: <TeamPage now={new Date('2026-12-07T10:00:00Z')} /> },
      { path: '/app/teams', element: <p>My teams list</p> },
    ],
    { initialEntries: ['/app/teams/team-1'] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('TeamPage', () => {
  let restore = () => {}
  beforeEach(() => queryClient.clear())
  afterEach(async () => {
    restore()
    const signOut = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) })
    await session.signOut()
    signOut.restore()
  })

  it('lists members with roles and flags the inactive ones; the owner can remove a member', async () => {
    session.signIn(sessionFor(riya))
    let team = teamDetail()
    const api = mockApi({
      'GET /teams/team-1': () => ({ status: 200, data: team }),
      'DELETE /teams/team-1/members/user-arjun': () => {
        team = { ...team, members: team.members.slice(0, 1) }
        return { status: 204 }
      },
    })
    restore = api.restore
    renderTeam()

    expect(await screen.findByRole('heading', { level: 1, name: 'Lecture Lens' })).toBeInTheDocument()
    expect(screen.getByText('1 member has not been active for 7 days.')).toBeInTheDocument()
    expect(screen.getByText('Inactive')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Leave team/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Remove Arjun Rao' }))
    const dialog = await screen.findByRole('dialog', { name: 'Remove Arjun Rao?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }))

    await screen.findByText('1 member')
    expect(screen.queryByText('Arjun Rao')).not.toBeInTheDocument()
  })

  it('lets a member leave', async () => {
    session.signIn(sessionFor(arjun))
    restore = mockApi({
      'GET /teams/team-1': () => ({ status: 200, data: teamDetail({ viewer: { isOwner: false } }) }),
      'POST /teams/team-1/leave': () => ({ status: 204 }),
    }).restore
    renderTeam()

    await userEvent.click(await screen.findByRole('button', { name: /Leave team/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Leave this team?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Leave team' }))

    expect(await screen.findByText('My teams list')).toBeInTheDocument()
  })

  it('does not reveal teams you are not on', async () => {
    session.signIn(sessionFor(arjun))
    restore = mockApi({}).restore
    renderTeam()
    expect(await screen.findByText('This team is not available')).toBeInTheDocument()
  })
})
