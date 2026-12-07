import type { IdeaStatus } from '@/features/ideas/types'
import type { SkillLevel } from '@/features/skills/types'

export type ApplicationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN'

export const applicationStatusLabel: Record<ApplicationStatus, string> = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  REJECTED: 'Declined',
  WITHDRAWN: 'Withdrawn',
}

/** One of my applications (GET /me/applications). */
export interface SentApplication {
  id: string
  ideaId: string
  ideaTitle: string
  ideaStatus: IdeaStatus
  roleId: string
  roleTitle: string
  message: string
  status: ApplicationStatus
  createdAt: string
  decidedAt: string | null
  /** Set once accepted. */
  teamId: string | null
}

export interface Applicant {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  timezone: string | null
  hoursPerWeek: number | null
  skills: { id: string; name: string; level: SkillLevel }[]
  /** The role's skills this person listed on their profile. */
  matchingSkillIds: string[]
}

/** An application as the idea's owner sees it (GET /ideas/{id}/applications). */
export interface ReceivedApplication {
  id: string
  roleId: string
  roleTitle: string
  applicant: Applicant
  message: string
  status: ApplicationStatus
  createdAt: string
  decidedAt: string | null
}

/** A live idea of mine with applications waiting (GET /me/inbox). */
export interface InboxEntry {
  ideaId: string
  ideaTitle: string
  pending: number
}

export const MESSAGE_MIN = 20
export const MESSAGE_MAX = 1000
