import { Badge } from '@/components/ui/badge'
import { ideaStatusLabel, type IdeaStatus } from '../types'

const variant: Record<IdeaStatus, 'default' | 'warning' | 'success' | 'secondary'> = {
  OPEN: 'default',
  TEAM_FORMING: 'warning',
  IN_PROGRESS: 'default',
  SHIPPED: 'success',
  ABANDONED: 'secondary',
}

/** Where the idea is in its life: recruiting, building, shipped or closed. */
export function IdeaStatusBadge({ status }: { status: IdeaStatus }) {
  return <Badge variant={variant[status]}>{ideaStatusLabel[status]}</Badge>
}
