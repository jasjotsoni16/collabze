/*
 * People paste links in many shapes. These helpers turn what they typed into the canonical form the API stores,
 * or return null when it cannot be a valid link. Empty input stays empty (the field is optional).
 */

const GITHUB_USERNAME = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/

/** "riya", "@riya", "github.com/riya", "https://www.github.com/riya/" → "https://github.com/riya". */
export function normalizeGithubUrl(input: string): string | null {
  const value = input.trim()
  if (value === '') return ''
  const withoutHost = value
    .replace(/^https?:\/\//i, '')
    .replace(/^(www\.)?github\.com\//i, '')
    .replace(/^@/, '')
    .replace(/\/+$/, '')
  if (withoutHost.includes('/') || /^https?:/i.test(withoutHost)) return null
  return GITHUB_USERNAME.test(withoutHost) ? `https://github.com/${withoutHost}` : null
}

/** "riya.dev" → "https://riya.dev". Only http(s) links with a real host name are accepted. */
export function normalizeWebUrl(input: string): string | null {
  const value = input.trim()
  if (value === '') return ''
  if (/\s/.test(value)) return null
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value)
  if (hasScheme && !/^https?:\/\//i.test(value)) return null
  const candidate = hasScheme ? value : `https://${value}`
  try {
    const url = new URL(candidate)
    const host = url.hostname
    if (!host.includes('.') || host.startsWith('.') || host.endsWith('.') || url.username || url.password) return null
    return candidate.length <= 200 ? candidate : null
  } catch {
    return null
  }
}

/** "https://github.com/riya" → "github.com/riya": short, readable label for a link. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '')
}
