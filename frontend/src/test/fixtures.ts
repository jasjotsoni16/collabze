import type { UserAccount } from '@/features/auth/types'
import type { IdeaDetail, IdeaSummary } from '@/features/ideas/types'
import type { Skill } from '@/features/skills/types'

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
    viewer: { isOwner: false, canSeeDetails: false },
    version: 0,
    ...overrides,
  }
}

export const sessionFor = (user: UserAccount) => ({
  accessToken: 'test-token',
  expiresAt: new Date(Date.now() + 900_000).toISOString(),
  user,
})
