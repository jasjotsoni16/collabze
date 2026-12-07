import { useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, CalendarDays, Clock, FileSearch, Flag, Globe, Lock } from 'lucide-react'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState } from '@/components/common/states'
import { UserAvatar } from '@/components/common/user-avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyApplications } from '@/features/applications/api'
import { ApplicationInbox } from '@/features/applications/components/application-inbox'
import { ApplyDialog } from '@/features/applications/components/apply-dialog'
import {
  PendingApplicationPanel,
  TeamMemberPanel,
} from '@/features/applications/components/my-application-panel'
import { useSession } from '@/features/auth/use-session'
import { useIdea } from '@/features/ideas/api'
import { RoleRow } from '@/features/ideas/components/idea-card'
import { IdeaOwnerActions } from '@/features/ideas/components/idea-owner-actions'
import { IdeaStatusBadge } from '@/features/ideas/components/idea-status-badge'
import { timezoneWindowLabel, weeksLabel } from '@/features/ideas/format'
import { ideaStageLabel, isRecruiting, type IdeaDetail } from '@/features/ideas/types'
import { ReportDialog } from '@/features/safety/components/report-dialog'
import type { ReportTarget } from '@/features/safety/types'
import { useMyTeams } from '@/features/teams/api'
import { formatRelative } from '@/lib/format'
import { useDocumentTitle } from '@/lib/use-document-title'

function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={className} aria-label={title}>
      <h2 className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function IdeaSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading idea">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-6 h-5 w-28" />
      <Skeleton className="mt-4 h-9 w-3/4" />
      <Skeleton className="mt-4 h-4 w-full max-w-2xl" />
      <Skeleton className="mt-2 h-4 w-2/3 max-w-xl" />
      <div className="mt-10 grid gap-8 @3xl:grid-cols-[1fr_18rem]">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    </div>
  )
}

function DetailsPanel({ idea }: { idea: IdeaDetail }) {
  if (idea.viewer.canSeeDetails) {
    return idea.details ? (
      <div className="rounded-xl border border-border bg-card p-5 text-sm leading-relaxed whitespace-pre-wrap shadow-xs">
        {idea.details}
      </div>
    ) : (
      <p className="rounded-xl border border-dashed border-border px-5 py-4 text-sm text-muted-foreground">
        No details yet. {idea.viewer.isOwner ? 'Add the plan, links and open questions for your team.' : ''}
      </p>
    )
  }
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-secondary/50 px-5 py-4">
      <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
      <div className="text-sm">
        <p className="font-medium">Only the team can read the full plan</p>
        <p className="mt-0.5 text-muted-foreground">
          The pitch, roles and commitment above are everything that is public. Members see the rest.
        </p>
      </div>
    </div>
  )
}

/** Public page of one idea. Owners manage it from here; members also see the details. */
export default function IdeaPage({ now }: { now?: Date }) {
  const { id = '' } = useParams()
  const location = useLocation()
  const idea = useIdea(id)
  useDocumentTitle(idea.data?.title)
  const signedIn = useSession().status === 'authenticated'
  const viewer = idea.data?.viewer
  // Only signed-in non-owners can have applications here; members and owners need their team.
  const myApplications = useMyApplications(signedIn && !!viewer && !viewer.isOwner && !viewer.isMember)
  const myTeams = useMyTeams(signedIn && !!viewer?.isMember)
  const [applyingFor, setApplyingFor] = useState<string | null>(null)
  const [reporting, setReporting] = useState<ReportTarget | null>(null)

  const back = (
    <Link
      to="/explore"
      className="inline-flex items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
      Explore
    </Link>
  )

  if (idea.isPending) return <div className="@container"><IdeaSkeleton /></div>

  if (idea.isError) {
    const error = toApiError(idea.error)
    return (
      <div className="space-y-6">
        {back}
        {error.status === 404 || error.status === 400 ? (
          <EmptyState
            icon={FileSearch}
            title="This idea does not exist"
            description="The link may be wrong, or the idea was removed."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/explore">Explore ideas</Link>
              </Button>
            }
          />
        ) : (
          <ErrorState message={error.message} onRetry={() => void idea.refetch()} />
        )}
      </div>
    )
  }

  const data = idea.data
  const { commitment, owner } = data
  const pending = myApplications.data?.find(
    (application) => application.ideaId === data.id && application.status === 'PENDING',
  )
  const team = myTeams.data?.find((entry) => entry.ideaId === data.id)
  const canApply = isRecruiting(data.status) && !data.viewer.isMember && !pending
  const applyAction = (roleId: string) =>
    signedIn ? (
      <Button size="xs" onClick={() => setApplyingFor(roleId)}>
        Apply
      </Button>
    ) : (
      <Button asChild size="xs">
        <Link to={`/login?next=${encodeURIComponent(location.pathname)}`}>Apply</Link>
      </Button>
    )
  return (
    <article className="@container">
      {back}

      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono text-[0.625rem] tracking-wider uppercase">
            {ideaStageLabel[data.stage]}
          </Badge>
          <IdeaStatusBadge status={data.status} />
          <span className="font-mono text-xs text-muted-foreground">
            Posted <time dateTime={data.createdAt}>{formatRelative(data.createdAt, now)}</time>
          </span>
        </div>
        <h1 className="mt-4 max-w-3xl font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {data.title}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">{data.summary}</p>
        {data.viewer.isOwner ? (
          <div className="mt-6">
            <IdeaOwnerActions idea={data} />
          </div>
        ) : null}
        {signedIn && !data.viewer.isOwner ? (
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 -ml-2 text-muted-foreground"
            onClick={() => setReporting({ type: 'IDEA', id: data.id, label: 'this idea' })}
          >
            <Flag data-icon="inline-start" strokeWidth={1.75} />
            Report idea
          </Button>
        ) : null}
        <ReportDialog target={reporting} onClose={() => setReporting(null)} />
        <div className="mt-6 max-w-3xl space-y-3 empty:hidden">
          {team ? (
            <TeamMemberPanel
              teamId={team.id}
              text={
                data.viewer.isOwner
                  ? `Your team has ${team.memberCount} ${team.memberCount === 1 ? 'person' : 'people'}.`
                  : `You are on this team as ${team.roleTitle}.`
              }
            />
          ) : null}
          {pending ? <PendingApplicationPanel application={pending} now={now} /> : null}
          {!isRecruiting(data.status) && !data.viewer.isMember ? (
            <p className="text-sm text-muted-foreground">This idea is not looking for people right now.</p>
          ) : null}
        </div>
      </header>

      <div className="mt-10 grid gap-10 @3xl:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-10">
          <Panel title="Roles needed">
            <ul className="divide-y divide-border rounded-xl border border-border bg-card shadow-xs">
              {data.roles.map((role) => (
                <RoleRow
                  key={role.id}
                  role={role}
                  showDescription
                  className="px-5 py-4"
                  action={canApply && role.filled < role.slots ? applyAction(role.id) : undefined}
                />
              ))}
            </ul>
          </Panel>
          <Panel title="Details">
            <DetailsPanel idea={data} />
          </Panel>
          {data.viewer.isOwner ? (
            <Panel title="Applications">
              <ApplicationInbox ideaId={data.id} now={now} />
            </Panel>
          ) : null}
        </div>

        <aside className="space-y-8">
          <Panel title="Posted by">
            <Link
              to={`/app/profile/${owner.username}`}
              className="flex items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <UserAvatar name={owner.displayName} src={owner.avatarUrl} size="lg" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium hover:underline">{owner.displayName}</span>
                <span className="block truncate font-mono text-xs text-muted-foreground">@{owner.username}</span>
              </span>
            </Link>
            <p className="mt-3 text-sm">
              <span className="text-muted-foreground">Will work as </span>
              {owner.role}
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Skills the owner brings">
              {owner.strengths.map((skill) => (
                <li key={skill.id}>
                  <Badge variant="skill">{skill.name}</Badge>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Commitment">
            <dl className="space-y-2.5 text-sm">
              {[
                { icon: Clock, term: 'Hours', value: `${commitment.hoursPerWeek} h/week` },
                { icon: CalendarDays, term: 'Duration', value: weeksLabel(commitment.durationWeeks) },
                { icon: Globe, term: 'Time zones', value: timezoneWindowLabel(commitment) },
              ].map(({ icon: Icon, term, value }) => (
                <div key={term} className="flex items-center gap-2.5">
                  <Icon className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                  <dt className="text-muted-foreground">{term}</dt>
                  <dd className="ml-auto font-mono text-xs">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          {data.stack.length > 0 ? (
            <Panel title="Tech stack">
              <ul className="flex flex-wrap gap-1.5">
                {data.stack.map((skill) => (
                  <li key={skill.id}>
                    <Badge variant="skill">{skill.name}</Badge>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </aside>
      </div>
      {signedIn && canApply ? (
        <ApplyDialog idea={data} roleId={applyingFor} onClose={() => setApplyingFor(null)} />
      ) : null}
    </article>
  )
}
