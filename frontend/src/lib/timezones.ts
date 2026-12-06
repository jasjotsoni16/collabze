/** The browser's own IANA time zone, e.g. "Asia/Kolkata". */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** "UTC+5:30", "UTC−3", "UTC" for a zone at a given moment (offsets change with daylight saving). */
export function utcOffsetLabel(timeZone: string, at: Date = new Date()): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value
  if (!part || part === 'GMT') return 'UTC'
  return part.replace('GMT', 'UTC').replace('-', '−')
}

export interface TimeZoneOption {
  value: string
  label: string
}

let cached: TimeZoneOption[] | null = null

/**
 * All IANA zones the browser knows, labelled with their current offset, plus the browser's own zone
 * (some browsers report an alias such as "Asia/Calcutta" that is not in the canonical list).
 */
export function timeZoneOptions(): TimeZoneOption[] {
  if (cached) return cached
  const zones = new Set(Intl.supportedValuesOf('timeZone'))
  zones.add(browserTimeZone())
  zones.add('UTC')
  const now = new Date()
  cached = [...zones]
    .sort((a, b) => a.localeCompare(b))
    .map((zone) => ({ value: zone, label: `${zone.replaceAll('_', ' ')} (${utcOffsetLabel(zone, now)})` }))
  return cached
}
