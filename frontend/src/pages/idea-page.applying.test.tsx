import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import { queryClient } from '@/lib/query-client'
import { arjun, ideaDetail, receivedApplication, riya, sentApplication, sessionFor } from '@/test/fixtures'
import { mockApi } from '@/test/mock-api'
import IdeaPage from './idea-page'

const NOW = new Date('2026-12-07T10:00:00Z')

function renderIdea() {
  const router = createMemoryRouter([{ path: '/ideas/:id', element: <IdeaPage now={NOW} /> }], {
    initialEntries: ['/ideas/idea-1'],
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('applying from the idea page', () => {
  let restore = () => {}
  beforeEach(() => queryClient.clear())
  afterEach(async () => {
    restore()
    const signOut = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) })
    await session.signOut()
    signOut.restore()
  })

  it('sends visitors to sign in first', async () => {
    restore = mockApi({ 'GET /ideas/idea-1': () => ({ status: 200, data: ideaDetail() }) }).restore
    renderIdea()

    expect(await screen.findByRole('link', { name: 'Apply' })).toHaveAttribute(
      'href',
      '/login?next=%2Fideas%2Fidea-1',
    )
  })

  it('lets a member apply with a note, then shows the pending application', async () => {
    session.signIn(sessionFor(arjun))
    let mine = [] as ReturnType<typeof sentApplication>[]
    const api = mockApi({
      'GET /ideas/idea-1': () => ({ status: 200, data: ideaDetail() }),
      'GET /me/applications': () => ({ status: 200, data: mine }),
      'POST /ideas/idea-1/applications': (config) => {
        mine = [sentApplication({ message: JSON.parse(config.data as string).message })]
        return { status: 201, data: mine[0] }
      },
    })
    restore = api.restore
    renderIdea()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Apply' }))
    const dialog = await screen.findByRole('dialog', { name: /Apply to Lecture Lens/ })
    await user.click(within(dialog).getByRole('button', { name: 'Send application' }))
    expect(await within(dialog).findByText(/Write at least 20 characters/)).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Note to the owner'), 'I built the upload API for a similar app last term.')
    await user.click(within(dialog).getByRole('button', { name: 'Send application' }))

    expect(await screen.findByText(/You applied for/)).toBeInTheDocument()
    const sent = api.calls.find((call) => call.url === '/ideas/idea-1/applications')!
    expect(JSON.parse(sent.data as string)).toEqual({
      roleId: 'role-1',
      message: 'I built the upload API for a similar app last term.',
    })
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument()
  })

  it('shows the owner who applied, with matching skills, and accepts them', async () => {
    session.signIn(sessionFor(riya))
    let inbox = [receivedApplication()]
    const api = mockApi({
      'GET /ideas/idea-1': () => ({
        status: 200,
        data: ideaDetail({ viewer: { isOwner: true, isMember: true, canSeeDetails: true } }),
      }),
      'GET /me/teams': () => ({ status: 200, data: [] }),
      'GET /ideas/idea-1/applications': () => ({ status: 200, data: inbox }),
      'POST /applications/app-1/accept': () => {
        inbox = [receivedApplication({ status: 'ACCEPTED', decidedAt: NOW.toISOString() })]
        return { status: 200, data: inbox[0] }
      },
    })
    restore = api.restore
    renderIdea()

    const card = (await screen.findByText('Arjun Rao')).closest('li')!
    expect(within(card).getByText('Spring Boot')).toHaveTextContent('(needed for this role)')
    expect(within(card).getByText(/8 h\/week/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument()

    await userEvent.click(within(card).getByRole('button', { name: 'Accept' }))

    expect(await screen.findByText('1 decided application')).toBeInTheDocument()
    expect(api.calls.some((call) => call.url === '/applications/app-1/accept')).toBe(true)
  })

  it('points members to their team instead of offering to apply', async () => {
    session.signIn(sessionFor(arjun))
    restore = mockApi({
      'GET /ideas/idea-1': () => ({
        status: 200,
        data: ideaDetail({ details: 'Repo invite in chat.', viewer: { isOwner: false, isMember: true, canSeeDetails: true } }),
      }),
      'GET /me/teams': () => ({
        status: 200,
        data: [
          {
            id: 'team-1',
            ideaId: 'idea-1',
            name: 'Lecture Lens',
            ideaStatus: 'TEAM_FORMING',
            roleTitle: 'Backend developer',
            teamRole: 'MEMBER',
            memberCount: 2,
            joinedAt: '2026-12-06T10:00:00Z',
          },
        ],
      }),
    }).restore
    renderIdea()

    expect(await screen.findByText('You are on this team as Backend developer.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open team' })).toHaveAttribute('href', '/app/teams/team-1')
    expect(screen.getByText('Repo invite in chat.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument()
  })
})
