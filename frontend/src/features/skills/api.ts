import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { Skill } from './types'

export const skillsApi = {
  all: () => api.get<Skill[]>('/skills').then((response) => response.data),
}

/** The curated skill list. It only changes with a deploy, so it is fetched once per visit. */
export function useSkills() {
  return useQuery({ queryKey: ['skills'], queryFn: skillsApi.all, staleTime: Infinity, gcTime: Infinity })
}
