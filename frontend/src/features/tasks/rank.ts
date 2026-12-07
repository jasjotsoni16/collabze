// Same algorithm as the server's Rank (task module): ranks over 0-9a-z, compared byte by byte, never ending in 0.
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'
const BASE = DIGITS.length

/** A rank strictly between `before` (null: top) and `after` (null: bottom). */
export function rankBetween(before: string | null, after: string | null): string {
  const a = before ?? ''
  const b = after !== null && a >= after ? null : after
  return midpoint(a, b)
}

function midpoint(a: string, b: string | null): string {
  if (b !== null) {
    let common = 0
    while (common < b.length && (a[common] ?? '0') === b[common]) common++
    if (common > 0) return b.slice(0, common) + midpoint(a.slice(common), b.slice(common))
  }
  const low = a === '' ? 0 : DIGITS.indexOf(a[0])
  const high = b === null ? BASE : DIGITS.indexOf(b[0])
  if (high - low > 1) return DIGITS[Math.floor((low + high + 1) / 2)]
  if (b !== null && b.length > 1) return b.slice(0, 1)
  return DIGITS[low] + midpoint(a.slice(1), null)
}
