import type { SkillCategory, SkillLevel } from '@/features/skills/types'

export interface ProfileSkill {
  id: string
  name: string
  slug: string
  category: SkillCategory
  level: SkillLevel
}

/** A member as anyone can see them (GET /users/{username}); never contains the email. */
export interface Profile {
  id: string
  username: string
  displayName: string
  bio: string | null
  avatarUrl: string | null
  githubUrl: string | null
  portfolioUrl: string | null
  timezone: string | null
  hoursPerWeek: number | null
  /** Strongest first, then by name. */
  skills: ProfileSkill[]
  /** ISO instant the account was created. */
  memberSince: string
}

export interface ProfileInput {
  displayName: string
  bio: string
  githubUrl: string
  portfolioUrl: string
}
