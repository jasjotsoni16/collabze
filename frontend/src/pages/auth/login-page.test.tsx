import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { queryClient } from '@/lib/query-client'
import { mockApi } from '@/test/mock-api'
import LoginPage from './login-page'

function renderLogin() {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/app', element: <p>app home</p> },
      { path: '/onboarding', element: <p>onboarding</p> },
    ],
    { initialEntries: ['/login'] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

async function submit(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

describe('LoginPage', () => {
  let restore = () => {}
  afterEach(() => restore())

  it('validates inline before calling the server', async () => {
    const mock = mockApi({})
    restore = mock.restore
    renderLogin()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Enter your email.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(mock.calls).toHaveLength(0)
  })

  it('shows the server message for wrong credentials', async () => {
    restore = mockApi({
      'POST /auth/login': () => ({
        status: 401,
        data: { title: 'Sign-in failed', status: 401, detail: 'Email or password is incorrect.', code: 'invalid_credentials' },
      }),
    }).restore
    renderLogin()

    await submit('riya@example.com', 'wrong password')

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
  })

  it('offers a new verification link when the email is not confirmed', async () => {
    const mock = mockApi({
      'POST /auth/login': () => ({
        status: 403,
        data: { title: 'Email not verified', status: 403, detail: 'Confirm your email first.', code: 'email_not_verified' },
      }),
      'POST /auth/verify-email/resend': () => ({ status: 202 }),
    })
    restore = mock.restore
    renderLogin()

    const user = await submit('riya@example.com', 'a long password')
    await user.click(await screen.findByRole('button', { name: 'send a new link' }))

    expect(await screen.findByText(/We sent a new link to riya@example.com/)).toBeInTheDocument()
    expect(mock.calls.at(-1)?.data).toBe(JSON.stringify({ email: 'riya@example.com' }))
  })

  it('signs in and continues to onboarding for a new account', async () => {
    restore = mockApi({
      'POST /auth/login': () => ({
        status: 200,
        data: {
          accessToken: 'token',
          expiresAt: new Date(Date.now() + 900_000).toISOString(),
          user: {
            id: '1', email: 'riya@example.com', username: 'riya', displayName: 'Riya', avatarUrl: null, timezone: null,
            hoursPerWeek: null, emailVerified: true, onboarded: false,
          },
        },
      }),
    }).restore
    renderLogin()

    await submit('riya@example.com', 'a long password')

    expect(await screen.findByText('onboarding')).toBeInTheDocument()
  })

  it('opens the shared demo account, or explains when there is none', async () => {
    let available = false
    restore = mockApi({
      'POST /auth/demo': () =>
        available
          ? {
              status: 200,
              data: {
                accessToken: 'token',
                expiresAt: new Date(Date.now() + 900_000).toISOString(),
                user: {
                  id: 'd', email: 'you@demo.collabze.invalid', username: 'demo', displayName: 'Sam (demo)',
                  avatarUrl: null, timezone: 'Europe/London', hoursPerWeek: 6, emailVerified: true, onboarded: true,
                  demo: true,
                },
              },
            }
          : {
              status: 404,
              data: { status: 404, title: 'No demo here', detail: 'This server has no demo account.', code: 'demo_unavailable' },
            },
    }).restore
    renderLogin()

    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Try the demo account' }))
    expect(await screen.findByText('This server has no demo account.')).toBeInTheDocument()

    available = true
    await user.click(screen.getByRole('button', { name: 'Try the demo account' }))
    expect(await screen.findByText('app home')).toBeInTheDocument()
  })
})
