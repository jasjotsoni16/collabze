import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Hourglass, Users } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { Button } from '@/components/ui/button'
import { formatRelative } from '@/lib/format'
import { applicationKeys, applicationsApi } from '../api'
import type { SentApplication } from '../types'

const box = 'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border px-4 py-3'

/** "You applied for Backend developer · Withdraw", shown to an applicant on the idea's page. */
export function PendingApplicationPanel({ application, now }: { application: SentApplication; now?: Date }) {
  const queryClient = useQueryClient()
  const withdraw = useMutation({
    mutationFn: () => applicationsApi.withdraw(application.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: applicationKeys.mine() })
      toast.success('Application withdrawn. You can apply for another role.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })
  return (
    <div className={`${box} border-warning/25 bg-warning-soft`} role="status">
      <Hourglass className="size-4 shrink-0 text-warning" strokeWidth={1.75} aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm">
        You applied for <span className="font-medium">{application.roleTitle}</span>{' '}
        <span className="text-muted-foreground">{formatRelative(application.createdAt, now)}</span>. The owner has
        not answered yet.
      </p>
      <Button variant="outline" size="sm" disabled={withdraw.isPending} onClick={() => withdraw.mutate()}>
        {withdraw.isPending ? 'Withdrawing…' : 'Withdraw'}
      </Button>
    </div>
  )
}

/** Shown to members (and the owner) on the idea's page: a way into the team space. */
export function TeamMemberPanel({ teamId, text }: { teamId: string; text: string }) {
  return (
    <div className={`${box} border-success/25 bg-success-soft`}>
      <Users className="size-4 shrink-0 text-success" strokeWidth={1.75} aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm">{text}</p>
      <Button asChild variant="outline" size="sm">
        <Link to={`/app/teams/${teamId}`}>Open team</Link>
      </Button>
    </div>
  )
}
