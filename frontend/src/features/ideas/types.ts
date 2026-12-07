import type { Skill } from '@/features/skills/types'

/** Lifecycle stage the owner reports for their idea. */
export type IdeaStage = 'IDEA' | 'PROTOTYPE' | 'BUILDING'

export const IDEA_STAGES: IdeaStage[] = ['IDEA', 'PROTOTYPE', 'BUILDING']

export const ideaStageLabel: Record<IdeaStage, string> = {
  IDEA: 'Idea',
  PROTOTYPE: 'Prototype',
  BUILDING: 'Building',
}

export const ideaStageHint: Record<IdeaStage, string> = {
  IDEA: 'Just the concept, no code yet',
  PROTOTYPE: 'Something rough already works',
  BUILDING: 'Actively building toward a release',
}

/** OPEN and TEAM_FORMING are recruiting; IN_PROGRESS is building; SHIPPED and ABANDONED are closed. */
export type IdeaStatus = 'OPEN' | 'TEAM_FORMING' | 'IN_PROGRESS' | 'SHIPPED' | 'ABANDONED'

export const ideaStatusLabel: Record<IdeaStatus, string> = {
  OPEN: 'Open',
  TEAM_FORMING: 'Team forming',
  IN_PROGRESS: 'In progress',
  SHIPPED: 'Shipped',
  ABANDONED: 'Closed',
}

export const isRecruiting = (status: IdeaStatus) => status === 'OPEN' || status === 'TEAM_FORMING'
export const isClosed = (status: IdeaStatus) => status === 'SHIPPED' || status === 'ABANDONED'

/** A role the owner needs filled, with the skills it requires. */
export interface IdeaRole {
  id: string
  title: string
  description: string | null
  slots: number
  filled: number
  skills: Skill[]
}

/** What the owner expects from every member, shown up front to prevent ghosting. */
export interface Commitment {
  hoursPerWeek: number
  durationWeeks: number
  /** Preferred window as whole-hour UTC offsets; both null means any time zone. */
  timezoneFrom: number | null
  timezoneTo: number | null
}

export interface IdeaOwner {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  /** What the owner will do on the team. */
  role: string
  /** Skills the owner brings. */
  strengths: Skill[]
}

/** Public summary of an idea: everything anyone can see. Details are members-only. */
export interface IdeaSummary {
  id: string
  title: string
  summary: string
  stage: IdeaStage
  status: IdeaStatus
  owner: IdeaOwner
  roles: IdeaRole[]
  /** Planned tech stack. */
  stack: Skill[]
  commitment: Commitment
  createdAt: string
}

/** One idea as the current viewer may see it (GET /ideas/{id}). */
export interface IdeaDetail extends IdeaSummary {
  updatedAt: string
  /** Null unless `viewer.canSeeDetails`. */
  details: string | null
  viewer: { isOwner: boolean; isMember: boolean; canSeeDetails: boolean }
  /** Send back when editing; a stale version gets 409 `stale_version`. */
  version: number
}

export interface IdeaPage {
  items: IdeaSummary[]
  /** Zero-based. */
  page: number
  size: number
  totalItems: number
  totalPages: number
}

/** Explore filters, mirrored in the URL. */
export interface IdeaFilters {
  q: string
  skills: string[]
  stage: IdeaStage | null
  maxHours: number | null
  page: number
}

export interface RoleInput {
  /** Present for an existing role, so its members and applications stay attached. */
  id: string | null
  title: string
  description: string
  slots: number
  skillIds: string[]
}

/** Body of POST /ideas and PUT /ideas/{id}. */
export interface IdeaInput {
  title: string
  summary: string
  details: string
  stage: IdeaStage
  ownerRole: string
  ownerSkillIds: string[]
  roles: RoleInput[]
  stackSkillIds: string[]
  hoursPerWeek: number
  durationWeeks: number
  timezoneFrom: number | null
  timezoneTo: number | null
  version?: number
}

/** Limits shared with the server. */
export const IDEA_LIMITS = {
  maxRoles: 6,
  maxRoleSkills: 8,
  maxOwnerSkills: 5,
  maxStack: 12,
  maxActive: 5,
} as const
