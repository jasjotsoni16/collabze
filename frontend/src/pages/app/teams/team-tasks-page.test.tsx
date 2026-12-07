import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import type { Task, TaskEvent, TaskStatus } from '@/features/tasks/types'
import { queryClient } from '@/lib/query-client'
import { arjun, riya, sessionFor, teamDetail } from '@/test/fixtures'
import { mockApi } from '@/test/mock-api'
import TeamPage from './team-page'
import TeamTasksPage from './team-tasks-page'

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
const task = (number: number, title: string, status: TaskStatus, position: string, extra: Partial<Task> = {}): Task => ({
  id: `task-${number}`,
  teamId: 'team-1',
  number,
  title,
  description: null,
  status,
  assignee: null,
  createdBy: person(riya),
  position,
  dueDate: null,
  version: 0,
  createdAt: '2026-12-07T09:00:00Z',
  updatedAt: '2026-12-07T09:00:00Z',
  ...extra,
})

function renderBoard() {
  const router = createMemoryRouter(
    [
      {
        path: '/app/teams/:id',
        element: <TeamPage now={now} />,
        children: [{ path: 'tasks', element: <TeamTasksPage /> }],
      },
    ],
    { initialEntries: ['/app/teams/team-1/tasks'] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

const column = (name: string) => screen.getByRole('list', { name: `${name} tasks` })
const titlesIn = (name: string) =>
  within(column(name))
    .queryAllByRole('button', { name: /^#\d+ / })
    .map((card) => card.getAttribute('aria-label'))

describe('TeamTasksPage', () => {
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

  it('shows the columns in rank order, takes live changes and moves a card with the menu', async () => {
    const api = mockApi({
      'GET /teams/team-1': () => ({ status: 200, data: teamDetail({ viewer: { isOwner: false } }) }),
      'GET /teams/team-1/tasks': () => ({
        status: 200,
        data: [
          task(2, 'Write the API', 'TODO', 'r'),
          task(1, 'Sketch the schema', 'TODO', 'i', { assignee: person(arjun), dueDate: '2026-12-05' }),
          task(3, 'Pick a name', 'DONE', 'i'),
        ],
      }),
      'POST /teams/team-1/tasks/task-2/move': (config) => {
        const body = JSON.parse(config.data as string)
        return { status: 200, data: task(2, 'Write the API', body.status, 'i', { version: 1 }) }
      },
    })
    restore = api.restore
    renderBoard()

    await screen.findByRole('heading', { name: /To do/ })
    expect(titlesIn('To do')).toEqual(['#1 Sketch the schema, To do', '#2 Write the API, To do'])
    expect(titlesIn('Done')).toEqual(['#3 Pick a name, Done'])
    expect(within(column('To do')).getByText('Overdue · 5 Dec')).toBeInTheDocument()
    expect(within(column('To do')).getByText('Assigned to Arjun Rao')).toBeInTheDocument()
    expect(screen.getByText('1 of 3 done')).toBeInTheDocument()

    act(() =>
      live.handlers.get('/topic/teams/team-1/tasks')?.({
        type: 'created',
        taskId: 'task-4',
        task: task(4, 'Deploy preview', 'IN_PROGRESS', 'i'),
      } satisfies TaskEvent),
    )
    await vi.waitFor(() => expect(titlesIn('In progress')).toEqual(['#4 Deploy preview, In progress']))

    await userEvent.click(screen.getByRole('button', { name: 'Move #2' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'In progress' }))
    await vi.waitFor(() =>
      expect(titlesIn('In progress')).toEqual(['#2 Write the API, In progress', '#4 Deploy preview, In progress']),
    )
    const move = api.calls.find((call) => call.url === '/teams/team-1/tasks/task-2/move')
    expect(JSON.parse(move?.data as string)).toEqual({
      version: 0,
      status: 'IN_PROGRESS',
      previousId: null,
      nextId: 'task-4',
    })

    act(() =>
      live.handlers.get('/topic/teams/team-1/tasks')?.({ type: 'deleted', taskId: 'task-3', task: null } satisfies TaskEvent),
    )
    await vi.waitFor(() => expect(titlesIn('Done')).toEqual([]))
  })

  it('adds a task with an assignee', async () => {
    const api = mockApi({
      'GET /teams/team-1': () => ({ status: 200, data: teamDetail() }),
      'GET /teams/team-1/tasks': () => ({ status: 200, data: [] }),
      'POST /teams/team-1/tasks': (config) => {
        const body = JSON.parse(config.data as string)
        return {
          status: 201,
          data: task(1, body.title, body.status, 'i', { assignee: body.assigneeId ? person(riya) : null }),
        }
      },
    })
    restore = api.restore
    renderBoard()

    await userEvent.click(await screen.findByRole('button', { name: 'New task' }))
    const dialog = await screen.findByRole('dialog', { name: 'New task' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add task' }))
    expect(await within(dialog).findByText('Give the task a title.')).toBeInTheDocument()
    await userEvent.type(within(dialog).getByLabelText('Title'), 'Set up CI')
    await userEvent.selectOptions(within(dialog).getByLabelText('Assignee'), riya.id)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add task' }))

    expect(await screen.findByRole('button', { name: '#1 Set up CI, To do' })).toBeInTheDocument()
    const create = api.calls.find((call) => call.method === 'post' && call.url === '/teams/team-1/tasks')
    expect(JSON.parse(create?.data as string)).toEqual({
      title: 'Set up CI',
      description: null,
      status: 'TODO',
      assigneeId: riya.id,
      dueDate: null,
    })
  })

  it('keeps an edit that lost a race and offers the latest version', async () => {
    let board = [task(1, 'Draft the README', 'TODO', 'i')]
    restore = mockApi({
      'GET /teams/team-1': () => ({ status: 200, data: teamDetail() }),
      'GET /teams/team-1/tasks': () => ({ status: 200, data: board }),
      'PATCH /teams/team-1/tasks/task-1': () => {
        // Riya saved first.
        board = [task(1, 'Draft the README with setup steps', 'TODO', 'i', { version: 1 })]
        return {
          status: 409,
          data: { status: 409, title: 'Task changed', detail: 'Someone changed #1.', code: 'stale_version' },
        }
      },
    }).restore
    renderBoard()

    await userEvent.click(await screen.findByRole('button', { name: 'Draft the README' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit #1' })
    const title = within(dialog).getByLabelText('Title')
    await userEvent.clear(title)
    await userEvent.type(title, 'Draft the readme')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save task' }))

    expect(await within(dialog).findByText('Someone else saved this task first')).toBeInTheDocument()
    expect(title).toHaveValue('Draft the readme')
    expect(within(dialog).getByRole('button', { name: 'Save task' })).toBeDisabled()
    await vi.waitFor(() => expect(screen.getByRole('button', { name: /#1 Draft the README with setup steps/, hidden: true })).toBeInTheDocument())
    await userEvent.click(within(dialog).getByRole('button', { name: 'Load latest version' }))
    expect(title).toHaveValue('Draft the README with setup steps')
    expect(within(dialog).getByRole('button', { name: 'Save task' })).toBeEnabled()
  })
})
