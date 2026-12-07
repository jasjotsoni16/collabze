import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import { queryClient } from '@/lib/query-client'
import { ideaDetail, riya, sessionFor } from '@/test/fixtures'
import { mockApi } from '@/test/mock-api'
import IdeaPage from './idea-page'

const NOW = new Date('2026-12-07T10:00:00Z')

function renderAt(path: string) {
  const router = createMemoryRouter([{ path: '/ideas/:id', element: <IdeaPage now={NOW} /> }], {
    initialEntries: [path],
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('IdeaPage', () => {
  let restore = () => {}
  beforeEach(() => queryClient.clear())
  afterEach(async () => {
    restore()
    const signOut = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) })
    await session.signOut()
    signOut.restore()
  })

  it('shows the public parts and locks the details for non-members', async () => {
    restore = mockApi({ 'GET /ideas/idea-1': () => ({ status: 200, data: ideaDetail() }) }).restore
    renderAt('/ideas/idea-1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Lecture Lens' })).toBeInTheDocument()
    expect(screen.getByText('Builds the upload API.')).toBeInTheDocument()
    expect(screen.getByText('Only the team can read the full plan')).toBeInTheDocument()
    expect(screen.getByText('UTC+4 – UTC+9')).toBeInTheDocument()
    expect(screen.getByText('2 days ago')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Edit/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Report idea' })).not.toBeInTheDocument()
  })

  it('lets a signed-in member report an idea they do not own', async () => {
    session.signIn(sessionFor(riya))
    restore = mockApi({
      'GET /ideas/idea-1': () => ({ status: 200, data: ideaDetail() }),
      'GET /me/applications': () => ({ status: 200, data: [] }),
    }).restore
    renderAt('/ideas/idea-1')

    await userEvent.click(await screen.findByRole('button', { name: 'Report idea' }))
    expect(await screen.findByRole('dialog', { name: 'Report this idea' })).toBeInTheDocument()
  })

  it('lets the owner read the details, edit and close the idea', async () => {
    session.signIn(sessionFor(riya))
    const owned = ideaDetail({ details: 'Repo: private for now.', viewer: { isOwner: true, isMember: true, canSeeDetails: true } })
    const api = mockApi({
      'GET /ideas/idea-1': () => ({ status: 200, data: owned }),
      'POST /ideas/idea-1/close': () => ({ status: 200, data: { ...owned, status: 'ABANDONED' } }),
    })
    restore = api.restore
    renderAt('/ideas/idea-1')

    expect(await screen.findByText('Repo: private for now.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Edit/ })).toHaveAttribute('href', '/app/ideas/idea-1/edit')

    await userEvent.click(screen.getByRole('button', { name: /Close idea/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Close this idea?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close idea' }))

    expect(await screen.findByRole('button', { name: /Reopen/ })).toBeInTheDocument()
    expect(screen.getByText('Closed')).toBeInTheDocument()
    expect(api.calls.some((call) => call.url === '/ideas/idea-1/close')).toBe(true)
  })

  it('explains a missing idea', async () => {
    restore = mockApi({}).restore
    renderAt('/ideas/nope')
    expect(await screen.findByText('This idea does not exist')).toBeInTheDocument()
  })
})
