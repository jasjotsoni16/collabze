import { useQuery, type QueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { removeTask, upsertTask } from './board'
import type { Task, TaskInput, TaskStatus } from './types'

export const taskKeys = {
  all: ['tasks'] as const,
  board: (teamId: string) => [...taskKeys.all, 'board', teamId] as const,
}

const base = (teamId: string) => `/teams/${encodeURIComponent(teamId)}/tasks`

export const tasksApi = {
  board: (teamId: string) => api.get<Task[]>(base(teamId)).then((response) => response.data),
  create: (teamId: string, input: TaskInput) => api.post<Task>(base(teamId), input).then((response) => response.data),
  update: (teamId: string, taskId: string, version: number, input: TaskInput) =>
    api
      .patch<Task>(`${base(teamId)}/${encodeURIComponent(taskId)}`, { ...input, version })
      .then((response) => response.data),
  move: (
    teamId: string,
    taskId: string,
    move: { version: number; status: TaskStatus; previousId: string | null; nextId: string | null },
  ) => api.post<Task>(`${base(teamId)}/${encodeURIComponent(taskId)}/move`, move).then((response) => response.data),
  remove: (teamId: string, taskId: string) =>
    api.delete<void>(`${base(teamId)}/${encodeURIComponent(taskId)}`).then(() => undefined),
}

/** The whole board. Live events keep it current; it refetches after a reconnect or a 409. */
export function useTaskBoard(teamId: string) {
  return useQuery({
    queryKey: taskKeys.board(teamId),
    queryFn: () => tasksApi.board(teamId),
    staleTime: Infinity,
    refetchOnMount: 'always',
  })
}

export function putTask(queryClient: QueryClient, task: Task) {
  queryClient.setQueryData<Task[]>(taskKeys.board(task.teamId), (tasks) => upsertTask(tasks, task))
}

export function dropTask(queryClient: QueryClient, teamId: string, taskId: string) {
  queryClient.setQueryData<Task[]>(taskKeys.board(teamId), (tasks) => removeTask(tasks, taskId))
}
