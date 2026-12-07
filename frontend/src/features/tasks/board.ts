import { rankBetween } from './rank'
import type { Task, TaskStatus } from './types'
import { TASK_STATUSES } from './types'

export type Columns = Record<TaskStatus, Task[]>

/** Byte-order comparison, the same order the server and database use for ranks. */
export function compareRank(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function toColumns(tasks: Task[]): Columns {
  const columns: Columns = { TODO: [], IN_PROGRESS: [], DONE: [] }
  for (const task of tasks) columns[task.status].push(task)
  for (const status of TASK_STATUSES) columns[status].sort((a, b) => compareRank(a.position, b.position))
  return columns
}

/** The cards just above and below `taskId` once it sits at `index` in `status` (itself left out). */
export function neighboursAt(columns: Columns, taskId: string, status: TaskStatus, index: number) {
  const column = columns[status].filter((task) => task.id !== taskId)
  const at = Math.max(0, Math.min(index, column.length))
  return { previousId: column[at - 1]?.id ?? null, nextId: column[at]?.id ?? null }
}

/** Moves a card locally while the server confirms, with the rank the server will most likely pick. */
export function moveLocally(tasks: Task[], taskId: string, status: TaskStatus, index: number): Task[] {
  const moving = tasks.find((task) => task.id === taskId)
  if (!moving) return tasks
  const columns = toColumns(tasks)
  const { previousId, nextId } = neighboursAt(columns, taskId, status, index)
  const rankOf = (id: string | null) => (id ? (tasks.find((task) => task.id === id)?.position ?? null) : null)
  const position = rankBetween(rankOf(previousId), rankOf(nextId))
  return tasks.map((task) => (task.id === taskId ? { ...task, status, position } : task))
}

/** Adds or replaces one card (live events, server answers). */
export function upsertTask(tasks: Task[] | undefined, task: Task): Task[] | undefined {
  if (!tasks) return tasks
  const exists = tasks.some((item) => item.id === task.id)
  if (!exists) return [...tasks, task]
  // An older echo (lower version) never overwrites a newer local copy.
  return tasks.map((item) => (item.id === task.id && item.version <= task.version ? task : item))
}

export function removeTask(tasks: Task[] | undefined, taskId: string): Task[] | undefined {
  return tasks?.filter((task) => task.id !== taskId)
}

/** "Due 12 Dec", "Due today", "Overdue · 3 Dec"; the date is a calendar day in the viewer's zone. */
export function dueLabel(dueDate: string, now: Date): { text: string; overdue: boolean } {
  const [year, month, day] = dueDate.split('-').map(Number)
  const due = new Date(year, month - 1, day)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000)
  const date = due.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(due.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  })
  if (days < 0) return { text: `Overdue · ${date}`, overdue: true }
  if (days === 0) return { text: 'Due today', overdue: false }
  if (days === 1) return { text: 'Due tomorrow', overdue: false }
  return { text: `Due ${date}`, overdue: false }
}
