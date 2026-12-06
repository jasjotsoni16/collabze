import { describe, expect, it } from 'vitest'
import { changePasswordSchema, signupSchema } from './schemas'

const valid = { displayName: 'Riya Sharma', username: 'riya_s', email: 'riya@example.com', password: 'long enough' }

describe('signupSchema', () => {
  it('accepts a valid sign-up', () => {
    expect(signupSchema.safeParse(valid).success).toBe(true)
  })

  it.each(['ab', '-riya', 'riya_', 'has space', 'a'.repeat(31)])('rejects the username %s', (username) => {
    expect(signupSchema.safeParse({ ...valid, username }).success).toBe(false)
  })

  it('counts bytes, not characters, against the 72-byte password limit', () => {
    expect(signupSchema.safeParse({ ...valid, password: 'é'.repeat(37) }).success).toBe(false)
    expect(signupSchema.safeParse({ ...valid, password: 'e'.repeat(72) }).success).toBe(true)
  })
})

describe('changePasswordSchema', () => {
  it('requires the repeated password to match', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'old one',
      newPassword: 'new password',
      confirm: 'different',
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['confirm'])
  })
})
