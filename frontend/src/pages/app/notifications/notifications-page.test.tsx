import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import { queryClient } from '@/lib/query-client'
import { notification, riya, sessionFor } from '@/test/fixtures'
import { mockApi } from '@/test/mock-api'
import NotificationsPage from './notifications-page'

const now = new Date('2026-12-07T10:00:00Z')

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/app/notifications', element: <NotificationsPage now={now} /> },
      { path: '/ideas/:id', element: <p>Idea page</p> },
    ],
    { initialEntries: ['/app/notifications'] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('NotificationsPage', () => {
  let restore = () => {}
  beforeEach(() => {
    queryClient.clear()
    session.signIn(sessionFor(riya))
  })
  afterEach(async () => {
    cleanup()
    restore()
    const signOut = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) })
    await session.signOut()
    signOut.restore()
  })

  it('lists notifications, pages to older ones and marks them all read', async () => {
    const first = Array.from({ length: 2 }, (_, index) =>
      notification({ id: `n-${index}`, read: index === 1, createdAt: '2026-12-07T09:00:00Z' }),
    )
    const older = notification({ id: 'n-old', type: 'MEMBER_LEFT', read: true, payload: { teamId: 't', teamName: 'Lecture Lens' } })
    let unread = 1
    const api = mockApi({
      'GET /me/notifications': (config) =>
        (config.params as { before?: string } | undefined)?.before === 'n-1'
          ? { status: 200, data: { items: [older], hasMore: false } }
          : { status: 200, data: { items: first, hasMore: true } },
      'GET /me/notifications/unread-count': () => ({ status: 200, data: { count: unread } }),
      'POST /me/notifications/read-all': () => {
        unread = 0
        return { status: 204 }
      },
    })
    restore = api.restore
    renderPage()

    expect(await screen.findByText('1 unread')).toBeInTheDocument()
    const list = screen.getByRole('list')
    expect(within(list).getAllByRole('link')).toHaveLength(2)
    expect(within(list).getAllByRole('img', { name: 'Unread' })).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Show older' }))
    expect(await within(list).findByText('left', { exact: false })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show older' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(await screen.findByText('You are all caught up.')).toBeInTheDocument()
    expect(within(list).queryByRole('img', { name: 'Unread' })).not.toBeInTheDocument()
  })

  it('marks one read when it is opened', async () => {
    const api = mockApi({
      'GET /me/notifications': () => ({ status: 200, data: { items: [notification()], hasMore: false } }),
      'GET /me/notifications/unread-count': () => ({ status: 200, data: { count: 1 } }),
      'POST /me/notifications/n-1/read': () => ({ status: 204 }),
    })
    restore = api.restore
    renderPage()

    await userEvent.click(await screen.findByRole('link', { name: /applied to be Backend developer/ }))
    expect(await screen.findByText('Idea page')).toBeInTheDocument()
    expect(api.calls.some((call) => call.url === '/me/notifications/n-1/read')).toBe(true)
  })

  it('explains what will show up when there is nothing yet', async () => {
    restore = mockApi({
      'GET /me/notifications': () => ({ status: 200, data: { items: [], hasMore: false } }),
      'GET /me/notifications/unread-count': () => ({ status: 200, data: { count: 0 } }),
    }).restore
    renderPage()
    expect(await screen.findByText('Nothing here yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
  })
})
