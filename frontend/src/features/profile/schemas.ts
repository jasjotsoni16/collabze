import { z } from 'zod'
import { normalizeGithubUrl, normalizeWebUrl } from '@/lib/profile-links'
import type { ProfileInput } from './types'

export const BIO_MAX = 500

/** Mirrors the backend's ProfileRequest. Links are checked in the forgiving shapes people type them in. */
export const profileSchema = z.object({
  displayName: z.string().trim().min(1, 'Enter your name.').max(60, 'Use at most 60 characters.'),
  bio: z.string().max(BIO_MAX, `Keep your bio under ${BIO_MAX} characters.`),
  githubUrl: z
    .string()
    .refine((value) => normalizeGithubUrl(value) !== null, 'Use your GitHub username or profile link.'),
  portfolioUrl: z
    .string()
    .refine((value) => normalizeWebUrl(value) !== null, 'Enter a link like https://your-site.dev'),
})
export type ProfileValues = z.infer<typeof profileSchema>

/** Form values → API body: canonical links, trimmed text. Call only after validation passed. */
export function toProfileInput(values: ProfileValues): ProfileInput {
  return {
    displayName: values.displayName.trim(),
    bio: values.bio.trim(),
    githubUrl: normalizeGithubUrl(values.githubUrl) ?? '',
    portfolioUrl: normalizeWebUrl(values.portfolioUrl) ?? '',
  }
}
