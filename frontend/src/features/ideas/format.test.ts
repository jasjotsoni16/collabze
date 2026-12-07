import { describe, expect, it } from 'vitest'
import { formatUtcOffset, localUtcOffset, timezoneWindowLabel } from './format'

describe('time zone labels', () => {
  it('formats whole-hour offsets with a real minus sign', () => {
    expect(formatUtcOffset(0)).toBe('UTC')
    expect(formatUtcOffset(5)).toBe('UTC+5')
    expect(formatUtcOffset(-3)).toBe('UTC−3')
  })

  it('describes the window', () => {
    expect(timezoneWindowLabel({ timezoneFrom: null, timezoneTo: null })).toBe('Any time zone')
    expect(timezoneWindowLabel({ timezoneFrom: 2, timezoneTo: 2 })).toBe('UTC+2')
    expect(timezoneWindowLabel({ timezoneFrom: 4, timezoneTo: 9 })).toBe('UTC+4 – UTC+9')
  })

  it('rounds the local offset to the hour and keeps it in range', () => {
    const at = (minutes: number) => ({ getTimezoneOffset: () => minutes }) as Date
    expect(localUtcOffset(at(-330))).toBe(6) // India, UTC+5:30, rounds to the nearest hour
    expect(localUtcOffset(at(300))).toBe(-5)
    expect(localUtcOffset(at(-840))).toBe(14)
  })
})
