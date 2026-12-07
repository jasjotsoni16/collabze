import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { useState, type ReactNode } from 'react'
import { queryClient } from '@/lib/query-client'
import { mockApi } from '@/test/mock-api'
import type { BlockedPerson, ReportTarget } from '../types'
import { BlockedList } from './blocked-list'
import { MemberSafetyMenu } from './member-safety-menu'
import { ReportDialog } from './report-dialog'

const now = new Date('2026-12-07T10:00:00Z')

function renderWith(element: ReactNode) {
  const router = createMemoryRouter([{ path: '/', element }], { initialEntries: ['/'] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

function ReportHarness({ target }: { target: ReportTarget }) {
  const [open, setOpen] = useState<ReportTarget | null>(null)
  return (
    <>
      <button type="button" onClick={() => setOpen(target)}>
        Open report
      </button>
      <ReportDialog target={open} onClose={() => setOpen(null)} />
    </>
  )
}

const arjunBlocked: BlockedPerson = {
  id: 'arjun-1',
  username: 'arjun',
  displayName: 'Arjun Rao',
  avatarUrl: null,
  blockedAt: '2026-12-06T10:00:00Z',
}

describe('safety', () => {
  let restore = () => {}
  beforeEach(() => queryClient.clear())
  afterEach(() => {
    cleanup()
    restore()
  })

  it('reports a message, asking for a note when the reason is "something else"', async () => {
    const api = mockApi({ 'POST /reports': () => ({ status: 202 }) })
    restore = api.restore
    renderWith(<ReportHarness target={{ type: 'MESSAGE', id: 'm-1', label: 'this message' }} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Open report' }))
    const dialog = await screen.findByRole('dialog', { name: 'Report this message' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }))
    expect(await within(dialog).findByText('Pick a reason.')).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('radio', { name: /Something else/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }))
    expect(await within(dialog).findByText('Tell us what is wrong.')).toBeInTheDocument()

    await userEvent.type(within(dialog).getByLabelText(/Note/), 'Posts the same link in every team.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }))

    await screen.findByRole('button', { name: 'Open report' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const sent = api.calls.find((call) => call.url === '/reports')
    expect(JSON.parse(sent?.data as string)).toEqual({
      targetType: 'MESSAGE',
      targetId: 'm-1',
      reason: 'OTHER',
      details: 'Posts the same link in every team.',
    })
  })

  it('shows a server refusal inside the dialog', async () => {
    restore = mockApi({
      'POST /reports': () => ({
        status: 409,
        data: { status: 409, title: 'Not needed', detail: "You can't report your own content.", code: 'own_content' },
      }),
    }).restore
    renderWith(<ReportHarness target={{ type: 'IDEA', id: 'idea-1', label: 'this idea' }} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Open report' }))
    const dialog = await screen.findByRole('dialog', { name: 'Report this idea' })
    await userEvent.click(within(dialog).getByRole('radio', { name: /Spam/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }))
    expect(await within(dialog).findByText("You can't report your own content.")).toBeInTheDocument()
  })

  it('blocks someone after a confirmation, then offers Unblock', async () => {
    let blocks: BlockedPerson[] = []
    const api = mockApi({
      'GET /me/blocks': () => ({ status: 200, data: blocks }),
      'PUT /me/blocks/arjun-1': () => {
        blocks = [arjunBlocked]
        return { status: 204 }
      },
    })
    restore = api.restore
    renderWith(<MemberSafetyMenu person={{ id: 'arjun-1', displayName: 'Arjun Rao' }} />)

    await userEvent.click(await screen.findByRole('button', { name: 'More actions for Arjun Rao' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Block' }))
    const confirm = await screen.findByRole('dialog', { name: 'Block Arjun Rao?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Block' }))

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.calls.some((call) => call.method === 'put' && call.url === '/me/blocks/arjun-1')).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'More actions for Arjun Rao' }))
    expect(await screen.findByRole('menuitem', { name: 'Unblock' })).toBeInTheDocument()
  })

  it('lists blocked people in Settings and unblocks them', async () => {
    let blocks: BlockedPerson[] = [arjunBlocked]
    restore = mockApi({
      'GET /me/blocks': () => ({ status: 200, data: blocks }),
      'DELETE /me/blocks/arjun-1': () => {
        blocks = []
        return { status: 204 }
      },
    }).restore
    renderWith(<BlockedList now={now} />)

    const list = await screen.findByRole('list', { name: 'Blocked people' })
    expect(within(list).getByRole('link', { name: 'Arjun Rao' })).toHaveAttribute('href', '/app/profile/arjun')
    expect(within(list).getByText('Blocked yesterday')).toBeInTheDocument()

    await userEvent.click(within(list).getByRole('button', { name: 'Unblock Arjun Rao' }))
    expect(await screen.findByText(/You haven.t blocked anyone/)).toBeInTheDocument()
  })
})
