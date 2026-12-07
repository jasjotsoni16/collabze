export type ReportTargetType = 'IDEA' | 'USER' | 'MESSAGE'
export type ReportReason = 'SPAM' | 'HARASSMENT' | 'INAPPROPRIATE' | 'SCAM' | 'OTHER'

export const REPORT_REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: 'SPAM', label: 'Spam', hint: 'Ads, repeated posts, or nothing to do with building.' },
  { value: 'HARASSMENT', label: 'Harassment', hint: 'Insults, threats or unwanted contact.' },
  { value: 'INAPPROPRIATE', label: 'Inappropriate', hint: 'Sexual, violent or hateful content.' },
  { value: 'SCAM', label: 'Scam', hint: 'Asks for money, credentials or unpaid work under false pretences.' },
  { value: 'OTHER', label: 'Something else', hint: 'Tell us in the note below.' },
]

export const NOTE_MAX = 1000

/** What is being reported, with a short name for the dialog title. */
export interface ReportTarget {
  type: ReportTargetType
  id: string
  /** "this idea", "Arjun Rao", "this message" */
  label: string
}

/** Someone I blocked (GET /me/blocks). */
export interface BlockedPerson {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  blockedAt: string
}
