import type { ReceivedApplication, SentApplication } from '@/features/applications/types'
import type { UserAccount } from '@/features/auth/types'
import type { IdeaDetail, IdeaSummary } from '@/features/ideas/types'
import type { Skill } from '@/features/skills/types'
import type { TeamDetail } from '@/features/teams/types'
import type { AppNotification } from '@/features/notifications/types'

/** Shared test data shaped exactly like API responses. */

export const skills: Skill[] = [
  { id: 'sk-ts', name: 'TypeScript', slug: 'typescript', category: 'LANGUAGE' },
  { id: 'sk-react', name: 'React', slug: 'react', category: 'FRONTEND' },
  { id: 'sk-spring', name: 'Spring Boot', slug: 'spring-boot', category: 'BACKEND' },
  { id: 'sk-pg', name: 'PostgreSQL', slug: 'postgresql', category: 'BACKEND' },
  { id: 'sk-figma', name: 'Figma', slug: 'figma', category: 'DESIGN' },
]

const skill = (slug: string) => skills.find((entry) => entry.slug === slug)!

export const riya: UserAccount = {
  id: 'user-riya',
  email: 'riya@example.com',
  username: 'riya',
  displayName: 'Riya Sharma',
  avatarUrl: null,
  timezone: 'Asia/Kolkata',
  hoursPerWeek: 6,
  emailVerified: true,
  onboarded: true,
}

export function ideaSummary(overrides: Partial<IdeaSummary> = {}): IdeaSummary {
  return {
    id: 'idea-1',
    title: 'Lecture Lens',
    summary: 'Searchable transcripts for recorded lectures.',
    stage: 'PROTOTYPE',
    status: 'OPEN',
    owner: {
      id: riya.id,
      username: riya.username,
      displayName: riya.displayName,
      avatarUrl: null,
      role: 'Frontend developer',
      strengths: [skill('react')],
    },
    roles: [
      {
        id: 'role-1',
        title: 'Backend developer',
        description: 'Builds the upload API.',
        slots: 1,
        filled: 0,
        skills: [skill('spring-boot'), skill('postgresql')],
      },
    ],
    stack: [skill('typescript')],
    commitment: { hoursPerWeek: 6, durationWeeks: 8, timezoneFrom: 4, timezoneTo: 9 },
    createdAt: '2026-12-05T10:00:00Z',
    ...overrides,
  }
}

export function ideaDetail(overrides: Partial<IdeaDetail> = {}): IdeaDetail {
  return {
    ...ideaSummary(),
    updatedAt: '2026-12-05T10:00:00Z',
    details: null,
    viewer: { isOwner: false, isMember: false, canSeeDetails: false },
    version: 0,
    ...overrides,
  }
}

export const sessionFor = (user: UserAccount) => ({
  accessToken: 'test-token',
  expiresAt: new Date(Date.now() + 900_000).toISOString(),
  user,
})

export const arjun: UserAccount = {
  ...riya,
  id: 'user-arjun',
  email: 'arjun@example.com',
  username: 'arjun',
  displayName: 'Arjun Rao',
}

export function sentApplication(overrides: Partial<SentApplication> = {}): SentApplication {
  return {
    id: 'app-1',
    ideaId: 'idea-1',
    ideaTitle: 'Lecture Lens',
    ideaStatus: 'OPEN',
    roleId: 'role-1',
    roleTitle: 'Backend developer',
    message: 'I have built two Spring Boot APIs and have 6 hours a week.',
    status: 'PENDING',
    createdAt: '2026-12-06T10:00:00Z',
    decidedAt: null,
    teamId: null,
    ...overrides,
  }
}

export function receivedApplication(overrides: Partial<ReceivedApplication> = {}): ReceivedApplication {
  return {
    id: 'app-1',
    roleId: 'role-1',
    roleTitle: 'Backend developer',
    applicant: {
      id: arjun.id,
      username: arjun.username,
      displayName: arjun.displayName,
      avatarUrl: null,
      timezone: 'Europe/Berlin',
      hoursPerWeek: 8,
      skills: [
        { id: 'sk-spring', name: 'Spring Boot', level: 'ADVANCED' },
        { id: 'sk-figma', name: 'Figma', level: 'BEGINNER' },
      ],
      matchingSkillIds: ['sk-spring'],
    },
    message: 'I have built two Spring Boot APIs and have 6 hours a week.',
    status: 'PENDING',
    createdAt: '2026-12-06T10:00:00Z',
    decidedAt: null,
    ...overrides,
  }
}

export function teamDetail(overrides: Partial<TeamDetail> = {}): TeamDetail {
  return {
    id: 'team-1',
    name: 'Lecture Lens',
    ideaId: 'idea-1',
    ideaStatus: 'TEAM_FORMING',
    members: [
      {
        userId: riya.id,
        username: riya.username,
        displayName: riya.displayName,
        avatarUrl: null,
        roleTitle: 'Frontend developer',
        teamRole: 'OWNER',
        joinedAt: '2026-12-01T10:00:00Z',
        lastActiveAt: '2026-12-07T09:00:00Z',
        inactive: false,
      },
      {
        userId: arjun.id,
        username: arjun.username,
        displayName: arjun.displayName,
        avatarUrl: null,
        roleTitle: 'Backend developer',
        teamRole: 'MEMBER',
        joinedAt: '2026-12-02T10:00:00Z',
        lastActiveAt: '2026-11-25T10:00:00Z',
        inactive: true,
      },
    ],
    viewer: { isOwner: true },
    ...overrides,
  }
}

export function notification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 'n-1',
    type: 'APPLICATION_RECEIVED',
    actor: { id: arjun.id, username: arjun.username, displayName: arjun.displayName, avatarUrl: null },
    payload: { ideaId: 'idea-1', ideaTitle: 'Lecture Lens', roleTitle: 'Backend developer', applicationId: 'app-1' },
    read: false,
    createdAt: '2026-12-07T09:30:00Z',
    ...overrides,
  }
}
