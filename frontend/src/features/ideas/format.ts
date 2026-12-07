import type { Commitment } from './types'

/** Whole-hour UTC offset as "UTC", "UTC+5" or "UTC−3" (with a real minus sign). */
export function formatUtcOffset(offset: number): string {
  if (offset === 0) return 'UTC'
  return offset > 0 ? `UTC+${offset}` : `UTC−${Math.abs(offset)}`
}

/** "Any time zone", "UTC+5" or "UTC+4 – UTC+9". */
export function timezoneWindowLabel({ timezoneFrom, timezoneTo }: Pick<Commitment, 'timezoneFrom' | 'timezoneTo'>) {
  if (timezoneFrom === null || timezoneTo === null) return 'Any time zone'
  if (timezoneFrom === timezoneTo) return formatUtcOffset(timezoneFrom)
  return `${formatUtcOffset(timezoneFrom)} – ${formatUtcOffset(timezoneTo)}`
}

/** Every whole-hour offset the server accepts, west to east. */
export const UTC_OFFSETS: number[] = Array.from({ length: 27 }, (_, index) => index - 12)

/**
 * The viewer's own UTC offset, rounded to the hour, for suggesting a window.
 * `now` is injectable so tests do not depend on the machine's time zone or DST.
 */
export function localUtcOffset(now: Date = new Date()): number {
  return Math.max(-12, Math.min(14, Math.round(-now.getTimezoneOffset() / 60)))
}

export function weeksLabel(weeks: number) {
  return weeks === 1 ? '1 week' : `${weeks} weeks`
}
