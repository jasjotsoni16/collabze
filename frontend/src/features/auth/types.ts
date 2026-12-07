/** The signed-in user's account, as returned by the API (never contains the password hash). */
export interface UserAccount {
  id: string
  email: string
  username: string
  displayName: string
  /** Same-origin URL of the profile picture; null until one is uploaded. */
  avatarUrl: string | null
  timezone: string | null
  hoursPerWeek: number | null
  emailVerified: boolean
  onboarded: boolean
  /** The shared demo account ("Try the demo"); its password can't be changed. */
  demo?: boolean
}

/** Body of every response that signs the user in. The refresh token travels separately, in an HttpOnly cookie. */
export interface SessionResponse {
  accessToken: string
  /** ISO instant; the client refreshes shortly before it. */
  expiresAt: string
  user: UserAccount
}

export type SessionState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: UserAccount }
