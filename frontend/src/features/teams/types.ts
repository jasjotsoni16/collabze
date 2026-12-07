import type { IdeaStatus } from '@/features/ideas/types'

export type TeamRole = 'OWNER' | 'MEMBER'

/** One of my teams (GET /me/teams). */
export interface TeamSummary {
  id: string
  ideaId: string
  name: string
  ideaStatus: IdeaStatus
  roleTitle: string
  teamRole: TeamRole
  memberCount: number
  joinedAt: string
}

export interface TeamMember {
  userId: string
  username: string
  displayName: string
  avatarUrl: string | null
  roleTitle: string
  teamRole: TeamRole
  joinedAt: string
  lastActiveAt: string
  /** No activity for 7 days. */
  inactive: boolean
}

/** A team as its members see it (GET /teams/{id}); outsiders get 404. */
export interface TeamDetail {
  id: string
  name: string
  ideaId: string
  ideaStatus: IdeaStatus
  members: TeamMember[]
  viewer: { isOwner: boolean }
}

/** A project on someone's public profile (GET /users/{username}/projects). */
export interface ProjectCredit {
  ideaId: string
  title: string
  status: IdeaStatus
  roleTitle: string
  teamRole: TeamRole
  joinedAt: string
}
