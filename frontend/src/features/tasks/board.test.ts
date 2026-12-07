import { describe, expect, it } from 'vitest'
import { dueLabel, moveLocally, neighboursAt, toColumns, upsertTask } from './board'
import { rankBetween } from './rank'
import type { Task, TaskStatus } from './types'

const card = (id: string, status: TaskStatus, position: string, version = 0): Task => ({
  id,
  teamId: 'team-1',
  number: Number(id.replace(/\D/g, '')) || 1,
  title: id,
  description: null,
  status,
  assignee: null,
  createdBy: null,
  position,
  dueDate: null,
  version,
  createdAt: '2026-12-07T09:00:00Z',
  updatedAt: '2026-12-07T09:00:00Z',
})

describe('rankBetween', () => {
  it('matches the server for the cases its tests pin down', () => {
    expect(rankBetween(null, null)).toBe('i')
    expect(rankBetween('i', null)).toBe('r')
    expect(rankBetween(null, 'i')).toBe('9')
    expect(rankBetween('i', 'j')).toBe('ii')
    expect(rankBetween('m', 'c') > 'm').toBe(true)
  })

  it('keeps a column strictly ordered under random inserts', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const column: string[] = []
    for (let i = 0; i < 500; i++) {
      const at = Math.floor(random() * (column.length + 1))
      column.splice(at, 0, rankBetween(column[at - 1] ?? null, column[at] ?? null))
    }
    const sorted = [...column].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    expect(column).toEqual(sorted)
    expect(new Set(column).size).toBe(column.length)
    expect(column.every((rank) => !rank.endsWith('0'))).toBe(true)
  })
})

describe('board helpers', () => {
  const tasks = [card('t1', 'TODO', 'i'), card('t2', 'TODO', 'r'), card('t3', 'DONE', 'i'), card('t4', 'TODO', '9')]

  it('groups by column in rank order', () => {
    const columns = toColumns(tasks)
    expect(columns.TODO.map((t) => t.id)).toEqual(['t4', 't1', 't2'])
    expect(columns.IN_PROGRESS).toEqual([])
    expect(columns.DONE.map((t) => t.id)).toEqual(['t3'])
  })

  it('finds the neighbours at a drop index, leaving out the card itself', () => {
    const columns = toColumns(tasks)
    expect(neighboursAt(columns, 't2', 'TODO', 0)).toEqual({ previousId: null, nextId: 't4' })
    expect(neighboursAt(columns, 't4', 'TODO', 1)).toEqual({ previousId: 't1', nextId: 't2' })
    expect(neighboursAt(columns, 't1', 'DONE', 1)).toEqual({ previousId: 't3', nextId: null })
    expect(neighboursAt(columns, 't1', 'IN_PROGRESS', 0)).toEqual({ previousId: null, nextId: null })
  })

  it('moves a card locally into place', () => {
    const moved = toColumns(moveLocally(tasks, 't2', 'TODO', 0))
    expect(moved.TODO.map((t) => t.id)).toEqual(['t2', 't4', 't1'])
    const across = toColumns(moveLocally(tasks, 't1', 'DONE', 0))
    expect(across.DONE.map((t) => t.id)).toEqual(['t1', 't3'])
    expect(across.TODO.map((t) => t.id)).toEqual(['t4', 't2'])
  })

  it('never lets an older echo overwrite a newer copy', () => {
    const newer = [card('t1', 'DONE', 'i', 3)]
    expect(upsertTask(newer, card('t1', 'TODO', 'i', 2))?.[0].status).toBe('DONE')
    expect(upsertTask(newer, card('t1', 'IN_PROGRESS', 'i', 4))?.[0].status).toBe('IN_PROGRESS')
    expect(upsertTask(newer, card('t9', 'TODO', 'i'))).toHaveLength(2)
  })

  it('words due dates relative to today', () => {
    const now = new Date(2026, 11, 7, 15, 0)
    expect(dueLabel('2026-12-07', now)).toEqual({ text: 'Due today', overdue: false })
    expect(dueLabel('2026-12-08', now)).toEqual({ text: 'Due tomorrow', overdue: false })
    expect(dueLabel('2026-12-20', now)).toEqual({ text: 'Due 20 Dec', overdue: false })
    expect(dueLabel('2026-12-03', now)).toEqual({ text: 'Overdue · 3 Dec', overdue: true })
    expect(dueLabel('2027-01-04', now).text).toBe('Due 4 Jan 2027')
  })
})
