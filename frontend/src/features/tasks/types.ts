export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE'

export const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'DONE']

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  DONE: 'Done',
}

export const TITLE_MAX = 200
export const DESCRIPTION_MAX = 5000

export interface TaskPerson {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

/** A card on the board (GET /teams/{id}/tasks). `version` goes back with every change. */
export interface Task {
  id: string
  teamId: string
  number: number
  title: string
  description: string | null
  status: TaskStatus
  assignee: TaskPerson | null
  createdBy: TaskPerson | null
  /** Fractional rank inside the column; compare as plain strings (byte order). */
  position: string
  /** ISO date (yyyy-mm-dd). */
  dueDate: string | null
  version: number
  createdAt: string
  updatedAt: string
}

export interface TaskInput {
  title: string
  description: string | null
  assigneeId: string | null
  dueDate: string | null
  status: TaskStatus
}

/** Pushed on /topic/teams/{id}/tasks. */
export type TaskEvent =
  | { type: 'created' | 'updated'; taskId: string; task: Task }
  | { type: 'deleted'; taskId: string; task: null }
