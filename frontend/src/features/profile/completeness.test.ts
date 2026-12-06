import { describe, expect, it } from 'vitest'
import { profileChecklist } from './completeness'
import type { Profile, ProfileSkill } from './types'

const skill = (name: string): ProfileSkill => ({ id: name, name, slug: name, category: 'FRONTEND', level: 'ADVANCED' })

const empty: Profile = {
  id: '1',
  username: 'riya',
  displayName: 'Riya',
  bio: null,
  avatarUrl: null,
  githubUrl: null,
  portfolioUrl: null,
  timezone: 'Asia/Kolkata',
  hoursPerWeek: 6,
  skills: [],
  memberSince: '2026-12-01T10:00:00Z',
}

describe('profileChecklist', () => {
  it('lists everything as missing for a fresh profile', () => {
    expect(profileChecklist(empty).filter((item) => item.done)).toEqual([])
  })

  it('counts a portfolio alone as a link and needs three skills', () => {
    const items = profileChecklist({
      ...empty,
      portfolioUrl: 'https://riya.dev',
      skills: [skill('React'), skill('Go')],
    })
    expect(items.find((item) => item.id === 'links')?.done).toBe(true)
    expect(items.find((item) => item.id === 'skills')?.done).toBe(false)
  })

  it('is complete when every item is filled', () => {
    const items = profileChecklist({
      ...empty,
      avatarUrl: '/api/v1/files/avatars/1/a.jpg',
      bio: 'Builds tools',
      githubUrl: 'https://github.com/riya',
      skills: [skill('React'), skill('Go'), skill('Figma')],
    })
    expect(items.every((item) => item.done)).toBe(true)
  })
})
