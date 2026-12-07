import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { IdeaDetail, IdeaFilters, IdeaInput, IdeaPage, IdeaSummary } from './types'

/** Cards per Explore page. */
export const PAGE_SIZE = 12

export const ideaKeys = {
  all: ['ideas'] as const,
  search: (filters: IdeaFilters) => [...ideaKeys.all, 'search', filters] as const,
  detail: (id: string) => [...ideaKeys.all, 'detail', id] as const,
  mine: () => [...ideaKeys.all, 'mine'] as const,
}

function searchParams(filters: IdeaFilters): URLSearchParams {
  const params = new URLSearchParams()
  const q = filters.q.trim()
  if (q) params.set('q', q)
  filters.skills.forEach((slug) => params.append('skill', slug))
  if (filters.stage) params.set('stage', filters.stage)
  if (filters.maxHours) params.set('maxHours', String(filters.maxHours))
  params.set('page', String(filters.page))
  params.set('size', String(PAGE_SIZE))
  return params
}

export const ideasApi = {
  search: (filters: IdeaFilters) =>
    api.get<IdeaPage>('/ideas', { params: searchParams(filters) }).then((response) => response.data),

  detail: (id: string) => api.get<IdeaDetail>(`/ideas/${encodeURIComponent(id)}`).then((response) => response.data),

  mine: () => api.get<IdeaSummary[]>('/me/ideas').then((response) => response.data),

  create: (input: IdeaInput) => api.post<IdeaDetail>('/ideas', input).then((response) => response.data),

  update: (id: string, input: IdeaInput) =>
    api.put<IdeaDetail>(`/ideas/${encodeURIComponent(id)}`, input).then((response) => response.data),

  close: (id: string) =>
    api.post<IdeaDetail>(`/ideas/${encodeURIComponent(id)}/close`).then((response) => response.data),

  /** Owner: IN_PROGRESS stops recruiting, TEAM_FORMING recruits again, SHIPPED marks it finished. */
  changeStatus: (id: string, status: 'IN_PROGRESS' | 'TEAM_FORMING' | 'SHIPPED') =>
    api.post<IdeaDetail>(`/ideas/${encodeURIComponent(id)}/status`, { status }).then((response) => response.data),

  reopen: (id: string) =>
    api.post<IdeaDetail>(`/ideas/${encodeURIComponent(id)}/reopen`).then((response) => response.data),
}

/** Explore results. The previous page stays on screen while the next one loads, so the grid does not jump. */
export function useIdeaSearch(filters: IdeaFilters, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ideaKeys.search(filters),
    queryFn: () => ideasApi.search(filters),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/**
 * One idea. The key does not include the viewer: the cache is cleared on sign-in and sign-out
 * (session store), so a members-only answer never outlives the session that fetched it.
 */
export function useIdea(id: string) {
  return useQuery({ queryKey: ideaKeys.detail(id), queryFn: () => ideasApi.detail(id) })
}

export function useMyIdeas() {
  return useQuery({ queryKey: ideaKeys.mine(), queryFn: ideasApi.mine })
}
