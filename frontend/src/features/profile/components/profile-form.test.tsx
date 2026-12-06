import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'
import { mockApi } from '@/test/mock-api'
import type { Profile } from '../types'
import { ProfileForm } from './profile-form'

const profile: Profile = {
  id: '1',
  username: 'riya',
  displayName: 'Riya Sharma',
  bio: null,
  avatarUrl: null,
  githubUrl: null,
  portfolioUrl: null,
  timezone: 'Asia/Kolkata',
  hoursPerWeek: 6,
  skills: [],
  memberSince: '2026-12-01T10:00:00Z',
}

function renderForm(onSaved = vi.fn()) {
  render(
    <QueryClientProvider client={queryClient}>
      <ProfileForm profile={profile} onSaved={onSaved} />
    </QueryClientProvider>,
  )
  return onSaved
}

describe('ProfileForm', () => {
  let restore = () => {}
  afterEach(() => restore())

  it('sends canonical links for the shapes people type', async () => {
    const mock = mockApi({
      'PUT /me/profile': (config) => ({ status: 200, data: { ...profile, ...JSON.parse(config.data as string) } }),
    })
    restore = mock.restore
    const onSaved = renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Bio'), '  Builds study tools.  ')
    await user.type(screen.getByLabelText('GitHub'), '@riya-s')
    await user.type(screen.getByLabelText('Portfolio or website'), 'riya.dev')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(JSON.parse(mock.calls[0].data as string)).toEqual({
      displayName: 'Riya Sharma',
      bio: 'Builds study tools.',
      githubUrl: 'https://github.com/riya-s',
      portfolioUrl: 'https://riya.dev',
    })
    expect(screen.getByLabelText('GitHub')).toHaveValue('https://github.com/riya-s')
  })

  it('flags links that cannot work before calling the server', async () => {
    const mock = mockApi({})
    restore = mock.restore
    renderForm()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('GitHub'), 'https://gitlab.com/riya')
    await user.type(screen.getByLabelText('Portfolio or website'), 'javascript:alert(1)')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    expect(await screen.findByText('Use your GitHub username or profile link.')).toBeInTheDocument()
    expect(screen.getByText('Enter a link like https://your-site.dev')).toBeInTheDocument()
    expect(mock.calls).toHaveLength(0)
  })

  it('shows server field errors next to the field', async () => {
    restore = mockApi({
      'PUT /me/profile': () => ({
        status: 400,
        data: {
          title: 'Validation failed',
          status: 400,
          detail: 'One or more fields are invalid.',
          errors: [{ field: 'displayName', message: 'Use at most 60 characters.' }],
        },
      }),
    }).restore
    renderForm()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Save profile' }))

    expect(await screen.findByText('Use at most 60 characters.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
  })
})
