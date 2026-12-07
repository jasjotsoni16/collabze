import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, Clock, Globe, Inbox, X } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { UserAvatar } from '@/components/common/user-avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ideaKeys } from '@/features/ideas/api'
import { teamKeys } from '@/features/teams/api'
import { formatRelative } from '@/lib/format'
import { utcOffsetLabel } from '@/lib/timezones'
import { cn } from '@/lib/utils'
import { applicationKeys, applicationsApi, useIdeaApplications } from '../api'
import type { ReceivedApplication } from '../types'
import { ApplicationStatusBadge } from './application-status-badge'

/** One application as the owner sees it, with accept and decline while it is pending. */
export function ApplicationCard({ application, ideaId, now }: { application: ReceivedApplication; ideaId: string; now?: Date }) {
  const queryClient = useQueryClient()
  const { applicant } = application
  const matching = new Set(applicant.matchingSkillIds)
  const decide = useMutation({
    mutationFn: (decision: 'accept' | 'reject') =>
      decision === 'accept' ? applicationsApi.accept(application.id) : applicationsApi.reject(application.id),
    onSuccess: (_, decision) => {
      void queryClient.invalidateQueries({ queryKey: applicationKeys.all })
      void queryClient.invalidateQueries({ queryKey: ideaKeys.detail(ideaId) })
      if (decision === 'accept') void queryClient.invalidateQueries({ queryKey: teamKeys.all })
      toast.success(
        decision === 'accept'
          ? `${applicant.displayName} joined the team as ${application.roleTitle}.`
          : `Application from ${applicant.displayName} declined.`,
      )
    },
    onError: (error) => {
      toast.error(toApiError(error).message)
      void queryClient.invalidateQueries({ queryKey: applicationKeys.forIdea(ideaId) })
      void queryClient.invalidateQueries({ queryKey: ideaKeys.detail(ideaId) })
    },
  })

  return (
    <li className="@container rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Link
          to={`/app/profile/${applicant.username}`}
          className="flex min-w-0 items-center gap-3 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <UserAvatar name={applicant.displayName} src={applicant.avatarUrl} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium hover:underline">{applicant.displayName}</span>
            <span className="block truncate font-mono text-xs text-muted-foreground">
              for {application.roleTitle} · {formatRelative(application.createdAt, now)}
            </span>
          </span>
        </Link>
        {application.status === 'PENDING' ? null : <ApplicationStatusBadge status={application.status} />}
      </div>

      <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">{application.message}</p>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          {applicant.hoursPerWeek ? `${applicant.hoursPerWeek} h/week` : 'Hours not set'}
        </span>
        <span className="flex items-center gap-1.5">
          <Globe className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          {applicant.timezone ? utcOffsetLabel(applicant.timezone) : 'Time zone not set'}
        </span>
      </div>

      {applicant.skills.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`Skills of ${applicant.displayName}`}>
          {applicant.skills.map((skill) => (
            <li key={skill.id}>
              <Badge
                variant={matching.has(skill.id) ? 'default' : 'skill'}
                className={cn(matching.has(skill.id) && 'font-mono text-[0.6875rem]')}
              >
                {matching.has(skill.id) ? <Check strokeWidth={2} aria-hidden="true" /> : null}
                {skill.name}
                {matching.has(skill.id) ? <span className="sr-only"> (needed for this role)</span> : null}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">No skills on their profile yet.</p>
      )}

      {application.status === 'PENDING' ? (
        <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-3">
          <Button variant="outline" size="sm" disabled={decide.isPending} onClick={() => decide.mutate('reject')}>
            <X data-icon="inline-start" strokeWidth={1.75} />
            Decline
          </Button>
          <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate('accept')}>
            <Check data-icon="inline-start" strokeWidth={1.75} />
            Accept
          </Button>
        </div>
      ) : null}
    </li>
  )
}

/** The owner's list of applications to one idea: waiting ones first, then decided ones. */
export function ApplicationInbox({ ideaId, now }: { ideaId: string; now?: Date }) {
  const applications = useIdeaApplications(ideaId)

  if (applications.isPending) return <ListSkeleton rows={1} />
  if (applications.isError) {
    return <ErrorState message={toApiError(applications.error).message} onRetry={() => void applications.refetch()} />
  }
  const pending = applications.data.filter((application) => application.status === 'PENDING')
  const decided = applications.data.filter((application) => application.status !== 'PENDING')
  if (applications.data.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title="No applications yet"
        description="When someone applies to a role, their note, skills and availability show up here."
      />
    )
  }
  return (
    <div className="space-y-6">
      {pending.length > 0 ? (
        <ul className="space-y-3" aria-label="Waiting for your answer">
          {pending.map((application) => (
            <ApplicationCard key={application.id} application={application} ideaId={ideaId} now={now} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nothing waiting. Decided applications are below.</p>
      )}
      {decided.length > 0 ? (
        <details className="group">
          <summary className="cursor-pointer text-sm text-muted-foreground select-none hover:text-foreground">
            {decided.length === 1 ? '1 decided application' : `${decided.length} decided applications`}
          </summary>
          <ul className="mt-3 space-y-3">
            {decided.map((application) => (
              <ApplicationCard key={application.id} application={application} ideaId={ideaId} now={now} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  )
}
