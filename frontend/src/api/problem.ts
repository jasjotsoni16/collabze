import { isAxiosError } from 'axios'

/** One invalid field, as returned by the backend's GlobalExceptionHandler. */
export interface FieldViolation {
  field: string
  message: string
}

/** RFC 9457 problem response. Every backend error has this shape. */
export interface ProblemDetail {
  type?: string
  title: string
  status: number
  detail?: string
  instance?: string
  /** Stable machine-readable reason, e.g. "email_not_verified". */
  code?: string
  errors?: FieldViolation[]
}

/** A failed API call, normalised so UI code never inspects raw Axios errors. */
export class ApiError extends Error {
  readonly status: number
  readonly title: string
  readonly code: string | undefined
  readonly fieldErrors: FieldViolation[]

  constructor(problem: ProblemDetail) {
    super(problem.detail ?? problem.title)
    this.name = 'ApiError'
    this.status = problem.status
    this.title = problem.title
    this.code = problem.code
    this.fieldErrors = problem.errors ?? []
  }

  /** Message for one form field, if the server rejected it. */
  fieldError(field: string): string | undefined {
    return this.fieldErrors.find((error) => error.field === field)?.message
  }
}

const NETWORK_PROBLEM: ProblemDetail = {
  title: 'Network error',
  status: 0,
  detail: 'Could not reach Collabze. Check your connection and try again.',
}

function isProblemDetail(value: unknown): value is ProblemDetail {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ProblemDetail).title === 'string' &&
    typeof (value as ProblemDetail).status === 'number'
  )
}

/** Converts anything thrown by an API call into an {@link ApiError}. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (isAxiosError(error)) {
    if (!error.response) return new ApiError(NETWORK_PROBLEM)
    const body: unknown = error.response.data
    if (isProblemDetail(body)) return new ApiError(body)
    return new ApiError({
      title: error.response.statusText || 'Request failed',
      status: error.response.status,
      detail: 'Something went wrong. Please try again.',
    })
  }
  return new ApiError({ title: 'Unexpected error', status: 0, detail: 'Something went wrong. Please try again.' })
}
