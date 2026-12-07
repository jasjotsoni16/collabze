import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { ProjectCredit, TeamDetail, TeamSummary } from './types'

export const teamKeys = {
  all: ['teams'] as const,
  mine: () => [...teamKeys.all, 'mine'] as const,
  detail: (id: string) => [...teamKeys.all, 'detail', id] as const,
  projects: (username: string) => [...teamKeys.all, 'projects', username.toLowerCase()] as const,
}

export const teamsApi = {
  mine: () => api.get<TeamSummary[]>('/me/teams').then((response) => response.data),
  detail: (id: string) => api.get<TeamDetail>(`/teams/${encodeURIComponent(id)}`).then((response) => response.data),
  leave: (id: string) => api.post<void>(`/teams/${encodeURIComponent(id)}/leave`).then(() => undefined),
  remove: (id: string, userId: string) =>
    api.delete<void>(`/teams/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`).then(() => undefined),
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
