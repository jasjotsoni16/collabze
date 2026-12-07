import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { session } from '@/features/auth/session'
import { queryClient } from '@/lib/query-client'
import { routes } from '@/routes/router'
import { ideaSummary, riya, sessionFor, skills } from '@/test/fixtures'
import { mockApi } from '@/test/mock-api'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const page = (items = [ideaSummary()], totalItems = items.length) => ({
  items,
  page: 0,
  size: 12,
  totalItems,
  totalPages: Math.ceil(totalItems / 12),
})

async function signOut() {
  const { restore } = mockApi({ 'POST /auth/logout': () => ({ status: 204 }) })
  await session.signOut()
  restore()
}

describe('Explore', () => {
  let restore = () => {}
  beforeEach(async () => {
    await signOut()
    queryClient.clear()
  })
  afterEach(() => restore())

  it('shows recruiting ideas to visitors, linking each card to its page', async () => {
    const api = mockApi({
      'GET /skills': () => ({ status: 200, data: skills }),
      'GET /ideas': () => ({ status: 200, data: page() }),
    })
    restore = api.restore
    renderAt('/explore')

    const link = await screen.findByRole('link', { name: 'Lecture Lens' })
    expect(link).toHaveAttribute('href', '/ideas/idea-1')
    expect(screen.getByText('1 idea')).toBeInTheDocument()
    expect(screen.getByText('UTC+4 – UTC+9')).toBeInTheDocument()
    // Visitors get the marketing shell, not the app sidebar.
    expect(screen.getByRole('link', { name: 'Get started' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'App' })).not.toBeInTheDocument()
  })

  it('reads filters from the URL and sends them to the API', async () => {
    const api = mockApi({
      'GET /skills': () => ({ status: 200, data: skills }),
      'GET /ideas': () => ({ status: 200, data: page([], 0) }),
    })
    restore = api.restore
    renderAt('/explore?q=lecture&skill=react&stage=IDEA&maxHours=8&page=2')

    expect(await screen.findByText('No ideas match these filters')).toBeInTheDocument()
    const params = api.calls.find((call) => call.url === '/ideas')!.params as URLSearchParams
    expect(params.toString()).toBe('q=lecture&skill=react&stage=IDEA&maxHours=8&page=1&size=12')
    expect(screen.getByRole('searchbox', { name: 'Search ideas and roles' })).toHaveValue('lecture')
    expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveValue('IDEA')
    expect(screen.getByRole('button', { name: 'Remove React' })).toBeInTheDocument()
  })

  it('changing a filter updates the URL and starts again from the first page', async () => {
    const api = mockApi({
      'GET /skills': () => ({ status: 200, data: skills }),
      'GET /ideas': () => ({ status: 200, data: page() }),
    })
    restore = api.restore
    const router = renderAt('/explore?page=3')
    await screen.findByRole('link', { name: 'Lecture Lens' })

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Hours per week' }), '4')

    await waitFor(() => expect(router.state.location.search).toBe('?maxHours=4'))
  })

  it('members see Explore inside the app shell', async () => {
    restore = mockApi({
      'GET /skills': () => ({ status: 200, data: skills }),
      'GET /ideas': () => ({ status: 200, data: page() }),
    }).restore
    session.signIn(sessionFor(riya))
    renderAt('/explore')

    expect(await screen.findByRole('link', { name: 'Lecture Lens' })).toBeInTheDocument()
    expect(screen.getAllByRole('navigation', { name: 'App' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'Explore ideas' })[0]).toHaveAttribute('aria-current', 'page')
  })
})
