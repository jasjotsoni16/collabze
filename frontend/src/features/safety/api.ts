import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { BlockedPerson, ReportReason, ReportTargetType } from './types'

export const safetyKeys = {
  all: ['safety'] as const,
  blocks: () => [...safetyKeys.all, 'blocks'] as const,
}

export const safetyApi = {
  report: (report: { targetType: ReportTargetType; targetId: string; reason: ReportReason; details: string | null }) =>
    api.post<void>('/reports', report).then(() => undefined),
  blocks: () => api.get<BlockedPerson[]>('/me/blocks').then((response) => response.data),
  block: (userId: string) => api.put<void>(`/me/blocks/${encodeURIComponent(userId)}`).then(() => undefined),
  unblock: (userId: string) => api.delete<void>(`/me/blocks/${encodeURIComponent(userId)}`).then(() => undefined),
}

/** The people I blocked; small, cached for the visit and refreshed after a change. */
export function useMyBlocks(enabled = true) {
  return useQuery({ queryKey: safetyKeys.blocks(), queryFn: safetyApi.blocks, enabled })
}
