import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { ApiError, toApiError } from './problem'

function axiosErrorWith(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() }
  const response = { status, statusText: 'Bad Request', data, headers: {}, config } as AxiosResponse
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, response)
}

describe('toApiError', () => {
  it('keeps the server ProblemDetail including field errors', () => {
    const error = toApiError(
      axiosErrorWith(400, {
        title: 'Validation failed',
        status: 400,
        detail: 'One or more fields are invalid.',
        errors: [{ field: 'title', message: 'must not be blank' }],
      }),
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(400)
    expect(error.message).toBe('One or more fields are invalid.')
    expect(error.fieldError('title')).toBe('must not be blank')
    expect(error.fieldError('summary')).toBeUndefined()
  })

  it('reports a network error when there is no response', () => {
    const error = toApiError(new AxiosError('Network Error', 'ERR_NETWORK'))
    expect(error.status).toBe(0)
    expect(error.message).toMatch(/could not reach collabze/i)
  })

  it('falls back to a generic message for non-problem bodies', () => {
    const error = toApiError(axiosErrorWith(502, '<html>Bad gateway</html>'))
    expect(error.status).toBe(502)
    expect(error.message).toBe('Something went wrong. Please try again.')
  })
})
