import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { ActivityPage, ProjectCredit, TeamDetail, TeamSummary } from './types'

export const teamKeys = {
  all: ['teams'] as const,
  mine: () => [...teamKeys.all, 'mine'] as const,
  detail: (id: string) => [...teamKeys.all, 'detail', id] as const,
  activity: (id: string) => [...teamKeys.all, 'activity', id] as const,
  projects: (username: string) => [...teamKeys.all, 'projects', username.toLowerCase()] as const,
}

export const teamsApi = {
  mine: () => api.get<TeamSummary[]>('/me/teams').then((response) => response.data),
  detail: (id: string) => api.get<TeamDetail>(`/teams/${encodeURIComponent(id)}`).then((response) => response.data),
  leave: (id: string) => api.post<void>(`/teams/${encodeURIComponent(id)}/leave`).then(() => undefined),
  remove: (id: string, userId: string) =>
    api.delete<void>(`/teams/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`).then(() => undefined),
  /** Hands the idea and team to another member; returns the team as the former owner now sees it. */
  transfer: (id: string, memberId: string) =>
    api.post<TeamDetail>(`/teams/${encodeURIComponent(id)}/owner`, { memberId }).then((response) => response.data),
  activity: (id: string, before?: string) =>
    api
      .get<ActivityPage>(`/teams/${encodeURIComponent(id)}/activity`, { params: before ? { before } : undefined })
      .then((response) => response.data),
  projects: (username: string) =>
    api.get<ProjectCredit[]>(`/users/${encodeURIComponent(username)}/projects`).then((response) => response.data),
}

export function useMyTeams(enabled = true) {
  return useQuery({ queryKey: teamKeys.mine(), queryFn: teamsApi.mine, enabled })
}

export function useTeam(id: string) {
  return useQuery({ queryKey: teamKeys.detail(id), queryFn: () => teamsApi.detail(id) })
}

export function useProjects(username: string) {
  return useQuery({ queryKey: teamKeys.projects(username), queryFn: () => teamsApi.projects(username) })
}

/** The team's activity log, newest first; `fetchNextPage` loads older entries. */
export function useTeamActivity(id: string) {
  return useInfiniteQuery({
    queryKey: teamKeys.activity(id),
    queryFn: ({ pageParam }) => teamsApi.activity(id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore ? last.items.at(-1)?.id : undefined),
  })
}
