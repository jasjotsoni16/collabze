import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { applicationKeys, applicationsApi, useMyApplications } from '@/features/applications/api'
import { ApplicationStatusBadge } from '@/features/applications/components/application-status-badge'
import type { SentApplication } from '@/features/applications/types'
import { formatRelative } from '@/lib/format'
import { useDocumentTitle } from '@/lib/use-document-title'

function SentRow({ application, now }: { application: SentApplication; now?: Date }) {
  const queryClient = useQueryClient()
  const withdraw = useMutation({
    mutationFn: () => applicationsApi.withdraw(application.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: applicationKeys.mine() })
      toast.success('Application withdrawn.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })
  const decided = application.decidedAt ?? application.createdAt
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/ideas/${application.ideaId}`}
            className="truncate text-sm font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {application.ideaTitle}
          </Link>
          <ApplicationStatusBadge status={application.status} />
        </div>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          {application.roleTitle} ·{' '}
          {application.status === 'PENDING'
            ? `sent ${formatRelative(application.createdAt, now)}`
            : `${formatRelative(decided, now)}`}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {application.status === 'PENDING' ? (
          <Button variant="outline" size="sm" disabled={withdraw.isPending} onClick={() => withdraw.mutate()}>
            {withdraw.isPending ? 'Withdrawing…' : 'Withdraw'}
          </Button>
        ) : null}
        {application.status === 'ACCEPTED' && application.teamId ? (
          <Button asChild size="sm">
            <Link to={`/app/teams/${application.teamId}`}>Open team</Link>
          </Button>
        ) : null}
      </div>
    </li>
  )
}

/** Everything I applied for, with the owner's answer. */
export default function MyApplicationsPage({ now }: { now?: Date }) {
  useDocumentTitle('My applications')
  const applications = useMyApplications()
  const pending = applications.data?.filter((application) => application.status === 'PENDING') ?? []
  const answered = applications.data?.filter((application) => application.status !== 'PENDING') ?? []

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-tight">My applications</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Roles you applied for. You can have one pending application per idea.
      </p>
      <div className="mt-8 space-y-8">
        {applications.isPending ? (
          <ListSkeleton rows={2} />
        ) : applications.isError ? (
          <ErrorState message={toApiError(applications.error).message} onRetry={() => void applications.refetch()} />
        ) : applications.data.length === 0 ? (
          <EmptyState
            icon={Send}
            title="You have not applied yet"
            description="Find an idea that needs your skills and apply for a role with a short note."
            action={
              <Button asChild size="sm">
                <Link to="/explore">Explore ideas</Link>
              </Button>
            }
          />
        ) : (
          [
            { title: 'Waiting for an answer', items: pending },
            { title: 'Answered', items: answered },
          ]
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <section key={group.title} aria-label={group.title}>
                <h2 className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">
                  {group.title}
                </h2>
                <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card shadow-xs">
                  {group.items.map((application) => (
                    <SentRow key={application.id} application={application} now={now} />
                  ))}
                </ul>
              </section>
            ))
        )}
      </div>
    </div>
  )
}
