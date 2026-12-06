import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/problem'
import { applyServerErrors, safeNextPath, tokenFromHash } from './forms'

describe('safeNextPath', () => {
  it('keeps same-site paths and rejects anything that could leave the site', () => {
    expect(safeNextPath('/app/settings?tab=1', '/app')).toBe('/app/settings?tab=1')
    expect(safeNextPath(null, '/app')).toBe('/app')
    expect(safeNextPath('https://evil.example', '/app')).toBe('/app')
    expect(safeNextPath('//evil.example', '/app')).toBe('/app')
    expect(safeNextPath('/\\evil.example', '/app')).toBe('/app')
  })
})

describe('tokenFromHash', () => {
  it('reads a well-formed token from the fragment only', () => {
    const token = 'a'.repeat(43)
    expect(tokenFromHash(`#token=${token}`)).toBe(token)
    expect(tokenFromHash('#token=<script>')).toBeNull()
    expect(tokenFromHash('')).toBeNull()
  })
})

describe('applyServerErrors', () => {
  it('puts known field errors on the form and returns nothing else', () => {
    const setError = vi.fn()
    const error = new ApiError({
      title: 'Conflict',
      status: 409,
      errors: [{ field: 'username', message: 'This username is already taken.' }],
    })

    expect(applyServerErrors(error, setError, ['username', 'email'])).toBeNull()
    expect(setError).toHaveBeenCalledWith(
      'username',
      { type: 'server', message: 'This username is already taken.' },
      { shouldFocus: true },
    )
  })

  it('returns errors that are not about a form field, for a banner', () => {
    const error = new ApiError({ title: 'Too many requests', status: 429, detail: 'Wait a moment.' })
    expect(applyServerErrors(error, vi.fn(), ['email'])?.message).toBe('Wait a moment.')
  })
})
