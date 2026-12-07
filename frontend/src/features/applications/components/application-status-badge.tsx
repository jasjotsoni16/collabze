import { Badge } from '@/components/ui/badge'
import { applicationStatusLabel, type ApplicationStatus } from '../types'

const variant: Record<ApplicationStatus, 'warning' | 'success' | 'secondary'> = {
  PENDING: 'warning',
  ACCEPTED: 'success',
  REJECTED: 'secondary',
  WITHDRAWN: 'secondary',
}

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge variant={variant[status]}>{applicationStatusLabel[status]}</Badge>
}
