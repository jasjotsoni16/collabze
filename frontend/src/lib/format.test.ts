import { describe, expect, it } from 'vitest'
import { formatRelative, initials, slotsLabel } from './format'

const now = new Date('2026-12-06T12:00:00Z')

describe('formatRelative', () => {
  it('describes past dates compactly', () => {
    expect(formatRelative('2026-12-04T12:00:00Z', now)).toBe('2 days ago')
    expect(formatRelative('2026-12-06T09:00:00Z', now)).toBe('3 hr. ago')
  })

  it('says now for the last minute', () => {
    expect(formatRelative('2026-12-06T11:59:30Z', now)).toBe('now')
  })
})

describe('slotsLabel', () => {
  it('counts open slots and reports full roles', () => {
    expect(slotsLabel(0, 1)).toBe('1 open')
    expect(slotsLabel(1, 3)).toBe('2 open')
    expect(slotsLabel(2, 2)).toBe('Filled')
  })
})

describe('initials', () => {
  it('uses first and last name', () => {
    expect(initials('Aisha Khan')).toBe('AK')
    expect(initials('  maya de la cruz ')).toBe('MC')
    expect(initials('Lin')).toBe('L')
    expect(initials('Sam (demo)')).toBe('S')
    expect(initials('— Ana')).toBe('A')
    expect(initials('')).toBe('?')
  })
})
