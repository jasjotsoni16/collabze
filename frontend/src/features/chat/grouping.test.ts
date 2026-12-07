import { describe, expect, it } from 'vitest'
import { toRows } from './grouping'
import type { ChatMessage } from './types'

const person = (id: string) => ({ id, username: id, displayName: id, avatarUrl: null })
const message = (id: string, sender: string, createdAt: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  teamId: 't',
  sender: person(sender),
  body: id,
  createdAt,
  editedAt: null,
  deleted: false,
  ...extra,
})

describe('toRows', () => {
  const now = new Date(2026, 11, 7, 18, 0)

  it('orders oldest first, groups runs by sender and marks new days', () => {
    const newestFirst = [
      message('m5', 'riya', new Date(2026, 11, 7, 9, 20).toISOString()),
      message('m4', 'riya', new Date(2026, 11, 7, 9, 1).toISOString()),
      message('m3', 'riya', new Date(2026, 11, 7, 9, 0).toISOString()),
      message('m2', 'arjun', new Date(2026, 11, 6, 22, 0).toISOString()),
      message('m1', 'arjun', new Date(2026, 11, 6, 21, 58).toISOString()),
    ]
    const rows = toRows(newestFirst, now)
    expect(rows.map((row) => row.message.id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5'])
    expect(rows.map((row) => row.startsGroup)).toEqual([true, false, true, false, true])
    expect(rows.map((row) => row.day)).toEqual(['Yesterday', null, 'Today', null, null])
  })

  it('starts a new group after a deleted message', () => {
    const rows = toRows(
      [
        message('b', 'riya', new Date(2026, 11, 7, 9, 1).toISOString()),
        message('a', 'riya', new Date(2026, 11, 7, 9, 0).toISOString(), { deleted: true, body: null }),
      ],
      now,
    )
    expect(rows[1].startsGroup).toBe(true)
  })
})
