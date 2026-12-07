import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import type { ChatEvent, ChatMessage } from '@/features/chat/types'
import { queryClient } from '@/lib/query-client'
import { arjun, riya, sessionFor, teamDetail } from '@/test/fixtures'
import { mockApi } from '@/test/mock-api'
import TeamChatPage from './team-chat-page'
import TeamPage from './team-page'

const live = vi.hoisted(() => ({ handlers: new Map<string, (body: unknown) => void>() }))
vi.mock('@/realtime/realtime', () => ({
  realtime: {
    subscribe: (destination: string, handler: (body: unknown) => void) => {
      live.handlers.set(destination, handler)
      return () => live.handlers.delete(destination)
    },
    onReconnect: () => () => undefined,
    getStatus: () => 'connected',
    subscribeStatus: () => () => undefined,
  },
}))

const now = new Date('2026-12-07T10:00:00Z')
const person = (user: typeof riya) => ({
  id: user.id,
  username: user.username,
  displayName: user.displayName,
  avatarUrl: null,
})
const message = (id: string, from: typeof riya, body: string, createdAt: string): ChatMessage => ({
  id,
  teamId: 'team-1',
  sender: person(from),
  body,
  createdAt,
  editedAt: null,
  deleted: false,
})

function renderChat() {
  const router = createMemoryRouter(
    [
      {
        path: '/app/teams/:id',
        element: <TeamPage now={now} />,
        children: [{ path: 'chat', element: <TeamChatPage /> }],
      },
    ],
    { initialEntries: ['/app/teams/team-1/chat'] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('TeamChatPage', () => {
  let restore = () => {}
  beforeEach(() => {
    queryClient.clear()
    live.handlers.clear()
    session.signIn(sessionFor(arjun))
  })
  afterEach(async () => {
    cleanup()
    restore()
    const signOut = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) })
    await session.signOut()
    signOut.restore()
  })

  it('shows history oldest first, sends with Enter and adds live messages', async () => {
    const api = mockApi({
      'GET /teams/team-1': () => ({ status: 200, data: teamDetail({ viewer: { isOwner: false } }) }),
      'GET /me/chat/unread': () => ({ status: 200, data: [{ teamId: 'team-1', count: 2 }] }),
      'GET /teams/team-1/messages': () => ({
        status: 200,
        data: {
          items: [
            message('m2', arjun, 'On it, API first.', '2026-12-07T09:01:00Z'),
            message('m1', riya, 'Welcome aboard!', '2026-12-07T09:00:00Z'),
          ],
          hasMore: false,
        },
      }),
      'POST /teams/team-1/messages': (config) => ({
        status: 201,
        data: message('m3', arjun, JSON.parse(config.data as string).body, '2026-12-07T09:59:00Z'),
      }),
      'POST /teams/team-1/messages/read': () => ({ status: 204 }),
    })
    restore = api.restore
    renderChat()

    const log = await screen.findByRole('log', { name: 'Messages' })
    const texts = () => within(log).getAllByText(/Welcome aboard!|On it, API first\.|Shipping the schema|Standup at 6\?/).map((n) => n.textContent)
    expect(texts()).toEqual(['Welcome aboard!', 'On it, API first.'])
    expect(screen.getByText('This is the start of Lecture Lens.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Chat\s*2 unread messages/ })).toBeInTheDocument()

    await userEvent.type(screen.getByRole('textbox', { name: 'Message' }), 'Shipping the schema today{Enter}')
    expect(await within(log).findByText('Shipping the schema today')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('')

    act(() =>
      live.handlers.get('/topic/teams/team-1/chat')?.({
        type: 'created',
        message: message('m4', riya, 'Standup at 6?', '2026-12-07T09:59:30Z'),
      } satisfies ChatEvent),
    )
    expect(await within(log).findByText('Standup at 6?')).toBeInTheDocument()
    // Our own message echoed back by the broadcast is not shown twice.
    act(() =>
      live.handlers.get('/topic/teams/team-1/chat')?.({
        type: 'created',
        message: message('m3', arjun, 'Shipping the schema today', '2026-12-07T09:59:00Z'),
      } satisfies ChatEvent),
    )
    expect(within(log).getAllByText('Shipping the schema today')).toHaveLength(1)

    await vi.waitFor(() => expect(api.calls.some((call) => call.url === '/teams/team-1/messages/read')).toBe(true))
  })

  it('edits and deletes your own message', async () => {
    let history = [message('m1', arjun, 'Draft with a typo', '2026-12-07T09:55:00Z')]
    restore = mockApi({
      'GET /teams/team-1': () => ({ status: 200, data: teamDetail({ viewer: { isOwner: false } }) }),
      'GET /teams/team-1/messages': () => ({ status: 200, data: { items: history, hasMore: false } }),
      'PATCH /teams/team-1/messages/m1': (config) => {
        history = [{ ...history[0], body: JSON.parse(config.data as string).body, editedAt: '2026-12-07T09:58:00Z' }]
        return { status: 200, data: history[0] }
      },
      'DELETE /teams/team-1/messages/m1': () => ({ status: 204 }),
      'POST /teams/team-1/messages/read': () => ({ status: 204 }),
    }).restore
    renderChat()

    await userEvent.click(await screen.findByRole('button', { name: /Actions for message from Arjun Rao/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }))
    const field = screen.getByRole('textbox', { name: 'Edit message' })
    await userEvent.clear(field)
    await userEvent.type(field, 'Draft without a typo{Enter}')
    expect(await screen.findByText('Draft without a typo')).toBeInTheDocument()
    expect(screen.getByText('(edited)')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Actions for message from Arjun Rao/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this message?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Message deleted')).toBeInTheDocument()
    expect(screen.queryByText('Draft without a typo')).not.toBeInTheDocument()
  })

  it('invites the first message when the channel is empty', async () => {
    restore = mockApi({
      'GET /teams/team-1': () => ({ status: 200, data: teamDetail() }),
      'GET /teams/team-1/messages': () => ({ status: 200, data: { items: [], hasMore: false } }),
    }).restore
    renderChat()
    expect(await screen.findByText('No messages yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })
})
