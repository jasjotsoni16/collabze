import type { Profile } from './types'

export interface ChecklistItem {
  id: 'avatar' | 'bio' | 'skills' | 'links'
  label: string
  done: boolean
  /** Where to fix it. */
  href: string
}

/** Skills a profile should list before owners can judge a match. */
export const RECOMMENDED_SKILLS = 3

/** What makes a profile convincing to an idea owner deciding on an application. */
export function profileChecklist(profile: Profile): ChecklistItem[] {
  return [
    { id: 'avatar', label: 'Add a profile picture', done: !!profile.avatarUrl, href: '/app/settings#profile' },
    { id: 'bio', label: 'Write a short bio', done: !!profile.bio, href: '/app/settings#profile' },
    {
      id: 'skills',
      label: `List at least ${RECOMMENDED_SKILLS} skills`,
      done: profile.skills.length >= RECOMMENDED_SKILLS,
      href: '/app/settings#skills',
    },
    {
      id: 'links',
      label: 'Link your GitHub or portfolio',
      done: !!(profile.githubUrl || profile.portfolioUrl),
      href: '/app/settings#profile',
    },
  ]
}
