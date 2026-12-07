import { api } from '@/api/client'
import type { SessionResponse, UserAccount } from './types'

export interface RegisterInput {
  displayName: string
  username: string
  email: string
  password: string
}

export const authApi = {
  register: (input: RegisterInput) => api.post<void>('/auth/register', input).then(() => undefined),

  usernameAvailable: (username: string) =>
    api
      .get<{ available: boolean }>('/auth/username-available', { params: { username } })
      .then((response) => response.data.available),

  verifyEmail: (token: string) =>
    api.post<SessionResponse>('/auth/verify-email', { token }).then((response) => response.data),

  resendVerification: (email: string) =>
    api.post<void>('/auth/verify-email/resend', { email }).then(() => undefined),

  /** Signs in to the shared demo account (404 `demo_unavailable` when the server has none). */
  demo: () => api.post<SessionResponse>('/auth/demo').then((response) => response.data),
  login: (email: string, password: string) =>
    api.post<SessionResponse>('/auth/login', { email, password }).then((response) => response.data),

  forgotPassword: (email: string) => api.post<void>('/auth/forgot-password', { email }).then(() => undefined),

  resetPassword: (token: string, password: string) =>
    api.post<void>('/auth/reset-password', { token, password }).then(() => undefined),

  changePassword: (currentPassword: string, newPassword: string) =>
    api
      .post<SessionResponse>('/auth/change-password', { currentPassword, newPassword })
      .then((response) => response.data),
}

export interface AvailabilityInput {
  timezone: string
  hoursPerWeek: number
}

export const accountApi = {
  me: () => api.get<UserAccount>('/me').then((response) => response.data),

  saveAvailability: (input: AvailabilityInput) =>
    api.put<UserAccount>('/me/onboarding', input).then((response) => response.data),
}
