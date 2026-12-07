import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { InboxEntry, ReceivedApplication, SentApplication } from './types'

export const applicationKeys = {
  all: ['applications'] as const,
  mine: () => [...applicationKeys.all, 'mine'] as const,
  inbox: () => [...applicationKeys.all, 'inbox'] as const,
  forIdea: (ideaId: string) => [...applicationKeys.all, 'idea', ideaId] as const,
}

export const applicationsApi = {
  apply: (ideaId: string, roleId: string, message: string) =>
    api
      .post<SentApplication>(`/ideas/${encodeURIComponent(ideaId)}/applications`, { roleId, message })
      .then((response) => response.data),

  mine: () => api.get<SentApplication[]>('/me/applications').then((response) => response.data),

  inbox: () => api.get<InboxEntry[]>('/me/inbox').then((response) => response.data),

  forIdea: (ideaId: string) =>
    api.get<ReceivedApplication[]>(`/ideas/${encodeURIComponent(ideaId)}/applications`).then((response) => response.data),

  withdraw: (id: string) =>
    api.post<SentApplication>(`/applications/${encodeURIComponent(id)}/withdraw`).then((response) => response.data),

  accept: (id: string) =>
    api.post<ReceivedApplication>(`/applications/${encodeURIComponent(id)}/accept`).then((response) => response.data),

  reject: (id: string) =>
    api.post<ReceivedApplication>(`/applications/${encodeURIComponent(id)}/reject`).then((response) => response.data),
}

/** My applications; pass `enabled: false` for visitors. */
export function useMyApplications(enabled = true) {
  return useQuery({ queryKey: applicationKeys.mine(), queryFn: applicationsApi.mine, enabled })
}

export function useInbox() {
  return useQuery({ queryKey: applicationKeys.inbox(), queryFn: applicationsApi.inbox })
}

/** Applications to one of my ideas (owner only). */
export function useIdeaApplications(ideaId: string, enabled = true) {
  return useQuery({ queryKey: applicationKeys.forIdea(ideaId), queryFn: () => applicationsApi.forIdea(ideaId), enabled })
}
