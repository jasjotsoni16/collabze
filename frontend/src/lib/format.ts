const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'short' })

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
]

/** "2 days ago", "in 3 hr", "now" — compact relative time for metadata lines. */
export function formatRelative(date: Date | string, now: Date = new Date()): string {
  const target = typeof date === 'string' ? new Date(date) : date
  const seconds = Math.round((target.getTime() - now.getTime()) / 1000)
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relativeTime.format(Math.round(seconds / size), unit)
  }
  return 'now'
}

/** Short slot status for a role: "1 open", "2 open" or "Filled". */
export function slotsLabel(filled: number, slots: number): string {
  const open = slots - filled
  if (open <= 0) return 'Filled'
  return open === 1 ? '1 open' : `${open} open`
}

/** "Aisha Khan" -> "AK": first and last initial for avatar fallbacks. */
export function initials(name: string): string {
  // Words that start with a letter or digit: "Sam (demo)" is "S", not "S(".
  const parts = name.trim().split(/\s+/).filter((part) => /^[\p{L}\p{N}]/u.test(part))
  if (parts.length === 0) return '?'
  const first = parts[0][0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : ''
  return (first + last).toUpperCase()
}
