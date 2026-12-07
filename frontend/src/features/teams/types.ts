import type { IdeaStatus } from '@/features/ideas/types'
import type { TaskStatus } from '@/features/tasks/types'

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

export type ActivityType =
  | 'MEMBER_JOINED'
  | 'MEMBER_LEFT'
  | 'MEMBER_REMOVED'
  | 'OWNERSHIP_TRANSFERRED'
  | 'STATUS_CHANGED'
  | 'TASK_CREATED'
  | 'TASK_ASSIGNED'
  | 'TASK_STATUS_CHANGED'
  | 'TASK_DELETED'

export interface ActivityPerson {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

/** One entry of the team's shared log (GET /teams/{id}/activity), members only. */
export interface ActivityEvent {
  id: string
  type: ActivityType
  /** Who did it; null if their account is gone. */
  actor: ActivityPerson | null
  /** Who it was done to (removed member, new owner). */
  subject: ActivityPerson | null
  payload: {
    roleTitle?: string
    from?: IdeaStatus
    to?: IdeaStatus
    /** Task entries: the task as it was. */
    number?: string
    title?: string
    fromColumn?: TaskStatus
    toColumn?: TaskStatus
  }
  createdAt: string
}

export interface ActivityPage {
  items: ActivityEvent[]
  hasMore: boolean
}
