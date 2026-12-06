export type SkillCategory =
  | 'LANGUAGE'
  | 'FRONTEND'
  | 'BACKEND'
  | 'MOBILE'
  | 'DATA'
  | 'DEVOPS'
  | 'DESIGN'
  | 'PRODUCT'
  | 'OTHER'

export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'

/** One entry of the curated list (GET /skills). */
export interface Skill {
  id: string
  name: string
  slug: string
  category: SkillCategory
}

/** A skill someone has picked, with how well they know it. */
export interface SkillChoice {
  skillId: string
  level: SkillLevel
}

/** Category order matches the server's; labels are for headings and filters. */
export const CATEGORY_LABELS: Record<SkillCategory, string> = {
  LANGUAGE: 'Languages',
  FRONTEND: 'Frontend',
  BACKEND: 'Backend & data stores',
  MOBILE: 'Mobile',
  DATA: 'Data & AI',
  DEVOPS: 'DevOps & cloud',
  DESIGN: 'Design',
  PRODUCT: 'Product',
  OTHER: 'Other',
}

export const LEVELS: SkillLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']

export const LEVEL_LABELS: Record<SkillLevel, string> = {
  BEGINNER: 'Learning',
  INTERMEDIATE: 'Comfortable',
  ADVANCED: 'Strong',
}

/** What each level means, so people rate themselves the same way. */
export const LEVEL_HINTS: Record<SkillLevel, string> = {
  BEGINNER: 'Learning it; can do small tasks with help',
  INTERMEDIATE: 'Can build features on my own',
  ADVANCED: 'Can lead it and review others',
}

/** Most skills a profile can list (matches the server). */
export const MAX_SKILLS = 20
