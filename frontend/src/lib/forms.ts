import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError, toApiError } from '@/api/problem'

/**
 * Puts server-side field errors (400 validation, 409 "username taken") next to the matching inputs.
 * Returns the error when it is not about specific fields, so the form can show it as a banner.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): ApiError | null {
  const apiError = toApiError(error)
  let matched = false
  for (const violation of apiError.fieldErrors) {
    if ((fields as readonly string[]).includes(violation.field)) {
      setError(violation.field as Path<T>, { type: 'server', message: violation.message }, { shouldFocus: !matched })
      matched = true
    }
  }
  return matched ? null : apiError
}

/** Only same-site paths are allowed as a post-login destination, never another origin. */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  return next
}

/** Reads `token` from the URL fragment (#token=...), where emailed links put it so servers never log it. */
export function tokenFromHash(hash: string): string | null {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  const token = params.get('token')
  return token && /^[A-Za-z0-9_-]{20,100}$/.test(token) ? token : null
}
