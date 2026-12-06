import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi } from '@/test/mock-api'
import { api, isPublicAuthPath, setRefreshHandler, tokenStore } from './client'
import { ApiError } from './problem'

describe('api client', () => {
  let restore = () => {}
  afterEach(() => {
    restore()
    setRefreshHandler(null)
    tokenStore.set(null)
  })

  it('refreshes once on a 401 and retries the request with the new token', async () => {
    tokenStore.set('expired-token')
    const mock = mockApi({
      'GET /me': (config) =>
        config.headers.Authorization === 'Bearer fresh-token'
          ? { status: 200, data: { username: 'riya' } }
          : { status: 401, data: { title: 'Unauthorized', status: 401 } },
    })
    restore = mock.restore
    const refresh = vi.fn(async () => {
      tokenStore.set('fresh-token')
      return 'fresh-token'
    })
    setRefreshHandler(refresh)

    const response = await api.get('/me')

    expect(response.data).toEqual({ username: 'riya' })
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(mock.calls).toHaveLength(2)
  })

  it('gives up with an ApiError when the refresh finds no session', async () => {
    const mock = mockApi({ 'GET /me': () => ({ status: 401, data: { title: 'Unauthorized', status: 401 } }) })
    restore = mock.restore
    setRefreshHandler(async () => null)

    await expect(api.get('/me')).rejects.toBeInstanceOf(ApiError)
    expect(mock.calls).toHaveLength(1)
  })

  it('never sends the bearer token to cookie-based auth endpoints, and never refreshes on their 401', async () => {
    tokenStore.set('some-token')
    const mock = mockApi({ 'POST /auth/refresh': () => ({ status: 401, data: { title: 'Unauthorized', status: 401 } }) })
    restore = mock.restore
    const refresh = vi.fn(async () => 'x')
    setRefreshHandler(refresh)

    await expect(api.post('/auth/refresh')).rejects.toMatchObject({ status: 401 })
    expect(mock.calls[0].headers.Authorization).toBeUndefined()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('treats change-password as an authenticated endpoint', () => {
    expect(isPublicAuthPath('/auth/login')).toBe(true)
    expect(isPublicAuthPath('/auth/change-password')).toBe(false)
    expect(isPublicAuthPath('/me')).toBe(false)
  })
})
