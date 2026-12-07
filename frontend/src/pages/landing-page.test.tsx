import { render, screen, within } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from '@/routes/router'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

describe('landing page', () => {
  it('explains the product and offers the two primary actions', () => {
    renderAt('/')

    expect(
      screen.getByRole('heading', { level: 1, name: 'Find the teammates your side project is missing' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /post an idea/i })).toHaveAttribute('href', '/app/ideas/new')
    expect(screen.getByRole('link', { name: /find a team/i })).toHaveAttribute('href', '/explore')
  })

  it('renders every section of the brief in order', () => {
    renderAt('/')

    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual([
      'From idea to shipped, with the right people',
      'Everything a small team needs, and nothing it does not',
      'Most teams don’t fail at forming. They fail in week three.',
      'Small projects, actually finished',
      'Questions people ask before they post',
      'Your idea needs a backend developer. Someone out there needs a project.',
    ])
  })

  it('shows the live idea preview built from the real IdeaCard', () => {
    renderAt('/')

    const card = screen.getByRole('article')
    expect(within(card).getByText('Backend developer')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Apply' })).toHaveAttribute('href', '/signup')
  })

  it('answers six FAQ questions', () => {
    renderAt('/')

    const faq = screen.getByRole('region', { name: 'Questions people ask before they post' })
    expect(within(faq).getAllByRole('button')).toHaveLength(6)
  })
})

describe('unknown routes', () => {
  it('show the designed 404 page', () => {
    renderAt('/does-not-exist')

    expect(screen.getByRole('heading', { name: 'This page doesn’t exist' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
  })
})
