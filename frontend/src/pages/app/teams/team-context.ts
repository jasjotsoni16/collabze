import { useOutletContext } from 'react-router'
import type { TeamDetail } from '@/features/teams/types'

/** What the team layout hands to its tabs. */
export interface TeamContext {
  team: TeamDetail
  now?: Date
}

export const useTeamContext = () => useOutletContext<TeamContext>()
