import { z } from 'zod'

/*
 * Client-side rules. They mirror the backend's Bean Validation exactly, so a form that passes here
 * is only rejected by the server for things the client cannot know (username taken, wrong password).
 */

export const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{1,28}[A-Za-z0-9]$/
export const USERNAME_HINT = '3–30 characters: letters, numbers, - and _, starting and ending with a letter or number.'

const email = z.string().trim().min(1, 'Enter your email.').max(254, 'Email is too long.').email('Enter a valid email address.')

const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.')
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Use a shorter password (at most 72 bytes).')

export const signupSchema = z.object({
  displayName: z.string().trim().min(1, 'Enter your name.').max(60, 'Use at most 60 characters.'),
  username: z.string().trim().regex(USERNAME_PATTERN, USERNAME_HINT),
  email,
  password: newPassword,
})
export type SignupValues = z.infer<typeof signupSchema>

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
})
export type LoginValues = z.infer<typeof loginSchema>

export const emailSchema = z.object({ email })
export type EmailValues = z.infer<typeof emailSchema>

export const resetPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((values) => values.password === values.confirm, {
    message: 'The passwords do not match.',
    path: ['confirm'],
  })
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword,
    confirm: z.string(),
  })
  .refine((values) => values.newPassword === values.confirm, {
    message: 'The passwords do not match.',
    path: ['confirm'],
  })
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>

export const availabilitySchema = z.object({
  timezone: z.string().min(1, 'Choose your time zone.'),
  hoursPerWeek: z
    .number({ error: 'Enter a number of hours.' })
    .int('Use whole hours.')
    .min(1, 'At least 1 hour per week.')
    .max(40, 'At most 40 hours per week.'),
})
export type AvailabilityValues = z.infer<typeof availabilitySchema>
