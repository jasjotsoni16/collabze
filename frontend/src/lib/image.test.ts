import { describe, expect, it } from 'vitest'
import { avatarFileProblem } from './image'

const file = (type: string, bytes = 1000) => new File([new Uint8Array(bytes)], 'me', { type })

describe('avatarFileProblem', () => {
  it('accepts common picture types', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/gif']) {
      expect(avatarFileProblem(file(type))).toBeNull()
    }
  })

  it('rejects other types and very large files', () => {
    expect(avatarFileProblem(file('image/svg+xml'))).toMatch(/JPEG, PNG, WebP or GIF/)
    expect(avatarFileProblem(file('application/pdf'))).toMatch(/JPEG, PNG, WebP or GIF/)
    expect(avatarFileProblem(file('image/png', 16 * 1024 * 1024))).toMatch(/larger than 15 MB/)
  })
})
