import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Clock, Globe, Inbox } from 'lucide-react'
import { toApiError } from '@/api/problem'
import { ErrorState } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useInbox, useMyApplications } from '@/features/applications/api'
import { ApplicationStatusBadge } from '@/features/applications/components/application-status-badge'
import { useCurrentUser } from '@/features/auth/use-session'
import { useIdeaSearch } from '@/features/ideas/api'
import { IdeaCard } from '@/features/ideas/components/idea-card'
import { IdeaStatusBadge } from '@/features/ideas/components/idea-status-badge'
import { EMPTY_FILTERS } from '@/features/ideas/filters'
import { useMarkRead, useNotifications } from '@/features/notifications/api'
import { NotificationItem } from '@/features/notifications/components/notification-item'
import { useMyProfile } from '@/features/profile/api'
import { ProfileChecklistCard } from '@/features/profile/components/profile-checklist-card'
import { useChatUnread } from '@/features/chat/api'
import { UnreadMessages } from '@/features/chat/components/unread-messages'
import { useMyTeams } from '@/features/teams/api'
import { formatRelative } from '@/lib/format'
import { utcOffsetLabel } from '@/lib/timezones'
import { useDocumentTitle } from '@/lib/use-document-title'

function greeting(hour: number): string {
  if (hour < 5) return 'Working late'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

const LIST_LIMIT = 4

function DashboardCard({ id, title, action, children }: {
  id: string
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col rounded-xl border border-border bg-card shadow-xs">
      <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3">
        <h2 id={id} className="text-base font-semibold tracking-tight">
          {title}
        </h2>
        {action}
      </div>
      <div className="flex-1 border-t border-border">{children}</div>
    </section>
  )
}

function CardSkeleton() {
  return (
    <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-3.5 w-3/4" />
      <Skeleton className="h-3.5 w-1/2" />
    </div>
  )
}

function Quiet({ children }: { children: ReactNode }) {
  return <p className="px-5 py-5 text-sm text-muted-foreground">{children}</p>
}

const rowLink =
  'flex items-center justify-between gap-3 px-5 py-3 text-sm transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset'

function SeeAll({ to, label }: { to: string; label: string }) {
  return (
    <Button asChild variant="ghost" size="sm">
      <Link to={to} aria-label={label}>
        See all
      </Link>
    </Button>
  )
}

function InboxBanner() {
  const inbox = useInbox()
  if (!inbox.data || inbox.data.length === 0) return null
  return (
    <section aria-labelledby="inbox-title" className="rounded-xl border border-primary/20 bg-primary-soft px-5 py-4">
      <h2 id="inbox-title" className="flex items-center gap-2 text-sm font-semibold">
        <Inbox className="size-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
        Waiting for your answer
      </h2>
      <ul className="mt-2 space-y-1">
        {inbox.data.map((entry) => (
          <li key={entry.ideaId}>
            <Link
              to={`/ideas/${entry.ideaId}`}
              className="inline-flex items-center gap-1.5 rounded-sm text-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="font-medium">{entry.ideaTitle}</span>{' '}
              <span className="text-muted-foreground">
                · {entry.pending} {entry.pending === 1 ? 'application' : 'applications'}
              </span>
              <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function TeamsCard() {
  const teams = useMyTeams()
  const unread = useChatUnread()
  return (
    <DashboardCard id="teams-title" title="My teams" action={<SeeAll to="/app/teams" label="See all teams" />}>
      {teams.isPending ? (
        <CardSkeleton />
      ) : teams.isError ? (
        <Quiet>{toApiError(teams.error).message}</Quiet>
      ) : teams.data.length === 0 ? (
        <Quiet>No team yet. A team starts when an owner accepts an application.</Quiet>
      ) : (
        <ul className="divide-y divide-border">
          {teams.data.slice(0, LIST_LIMIT).map((team) => (
            <li key={team.id}>
              <Link to={`/app/teams/${team.id}`} className={rowLink}>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{team.name}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">{team.roleTitle}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <UnreadMessages count={unread.data?.get(team.id)} />
                  <IdeaStatusBadge status={team.ideaStatus} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  )
}

function ApplicationsCard({ now }: { now?: Date }) {
  const applications = useMyApplications()
  const recent = applications.data?.filter((application) => application.status !== 'WITHDRAWN') ?? []
  return (
    <DashboardCard
      id="applications-title"
      title="My applications"
      action={<SeeAll to="/app/applications" label="See all applications" />}
    >
      {applications.isPending ? (
        <CardSkeleton />
      ) : applications.isError ? (
        <Quiet>{toApiError(applications.error).message}</Quiet>
      ) : recent.length === 0 ? (
        <Quiet>
          You have not applied for a role yet.{' '}
          <Link to="/explore" className="font-medium text-foreground underline underline-offset-4">
            Explore ideas
          </Link>
        </Quiet>
      ) : (
        <ul className="divide-y divide-border">
          {recent.slice(0, LIST_LIMIT).map((application) => (
            <li key={application.id}>
              <Link to={`/ideas/${application.ideaId}`} className={rowLink}>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{application.ideaTitle}</span>
                  <span className="block truncate font-mono text-xs text-muted-foreground">
                    {application.roleTitle} · {formatRelative(application.decidedAt ?? application.createdAt, now)}
                  </span>
                </span>
                <ApplicationStatusBadge status={application.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  )
}

function NotificationsCard({ now }: { now?: Date }) {
  const notifications = useNotifications()
  const markRead = useMarkRead()
  const recent = notifications.data?.pages[0]?.items.slice(0, LIST_LIMIT) ?? []
  return (
    <DashboardCard
      id="notifications-title"
      title="Recent notifications"
      action={<SeeAll to="/app/notifications" label="See all notifications" />}
    >
      {notifications.isPending ? (
        <CardSkeleton />
      ) : notifications.isError ? (
        <Quiet>{toApiError(notifications.error).message}</Quiet>
      ) : recent.length === 0 ? (
        <Quiet>Nothing yet. Applications, answers and team changes show up here.</Quiet>
      ) : (
        <ul className="divide-y divide-border">
          {recent.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              now={now}
              compact
              onOpen={(opened) => (opened.read ? undefined : markRead.mutate(opened.id))}
            />
          ))}
        </ul>
      )}
    </DashboardCard>
  )
}

/** Recruiting ideas that need the skills on my profile; my own ideas are left out. */
function Recommended({ now }: { now?: Date }) {
  const user = useCurrentUser()
  const profile = useMyProfile()
  const slugs = useMemo(() => profile.data?.skills.slice(0, 5).map((skill) => skill.slug) ?? [], [profile.data])
  const filters = useMemo(() => ({ ...EMPTY_FILTERS, skills: slugs }), [slugs])
  // Wait for the profile: searching without skills would return every idea.
  const ideas = useIdeaSearch(filters, { enabled: slugs.length > 0 })
  const items = ideas.data?.items.filter((idea) => idea.owner.id !== user.id).slice(0, 2) ?? []

  return (
    <section aria-labelledby="recommended-title" className="@container">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="recommended-title" className="text-base font-semibold tracking-tight">
            Ideas that need your skills
          </h2>
          {slugs.length > 0 ? (
            <p className="mt-0.5 text-sm text-muted-foreground">
              Matched on{' '}
              {profile.data?.skills.slice(0, 5).map((skill, index) => (
                <span key={skill.id}>
                  {index > 0 ? ', ' : ''}
                  <Badge variant="skill" className="align-middle">
                    {skill.name}
                  </Badge>
                </span>
              ))}
            </p>
          ) : null}
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link to="/explore">Explore all</Link>
        </Button>
      </div>
      <div className="mt-4">
        {profile.isPending || (slugs.length > 0 && ideas.isPending) ? (
          <div className="grid gap-4 @2xl:grid-cols-2">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        ) : profile.isError ? (
          <ErrorState message={toApiError(profile.error).message} onRetry={() => void profile.refetch()} />
        ) : ideas.isError ? (
          <ErrorState message={toApiError(ideas.error).message} onRetry={() => void ideas.refetch()} />
        ) : slugs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-5 py-5 text-sm text-muted-foreground">
            Add skills to your profile and ideas that need them show up here.{' '}
            <Link to="/app/settings#skills" className="font-medium text-foreground underline underline-offset-4">
              Add skills
            </Link>
          </p>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-5 py-5 text-sm text-muted-foreground">
            No recruiting ideas need your skills right now. Check Explore for everything else.
          </p>
        ) : (
          <ul className="grid gap-4 @2xl:grid-cols-2">
            {items.map((idea) => (
              <li key={idea.id} className="flex">
                <IdeaCard idea={idea} href={`/ideas/${idea.id}`} now={now} className="w-full" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function AvailabilityCard() {
  const user = useCurrentUser()
  return (
    <DashboardCard
      id="availability-title"
      title="Your availability"
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/app/settings#availability">Edit</Link>
        </Button>
      }
    >
      <p className="px-5 pt-3 text-sm text-muted-foreground">What idea owners see when you apply.</p>
      <dl className="mt-2 divide-y divide-border text-sm">
        <div className="flex items-center justify-between gap-4 px-5 py-3">
          <dt className="flex items-center gap-2 text-muted-foreground">
            <Clock className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Hours per week
          </dt>
          <dd className="font-mono text-xs">{user.hoursPerWeek ?? '—'} h</dd>
        </div>
        <div className="flex items-center justify-between gap-4 px-5 py-3">
          <dt className="flex items-center gap-2 text-muted-foreground">
            <Globe className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Time zone
          </dt>
          <dd className="truncate font-mono text-xs">
            {user.timezone ? `${user.timezone.replaceAll('_', ' ')} · ${utcOffsetLabel(user.timezone)}` : '—'}
          </dd>
        </div>
      </dl>
    </DashboardCard>
  )
}

/** Home: answers owed, my teams, my applications, recent notifications, ideas for me, then my profile. */
export default function DashboardPage({ now }: { now?: Date }) {
  useDocumentTitle('Dashboard')
  const user = useCurrentUser()
  const firstName = user.displayName.split(/\s+/)[0]
  const [hour] = useState(() => (now ?? new Date()).getHours())

  return (
    <div className="space-y-10">
      <header>
        <p className="font-mono text-xs text-muted-foreground">// dashboard</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
          {greeting(hour)}, {firstName}
        </h1>
      </header>

      <InboxBanner />

      <div className="grid items-start gap-5 md:grid-cols-2">
        <TeamsCard />
        <ApplicationsCard now={now} />
      </div>

      <NotificationsCard now={now} />

      <Recommended now={now} />

      <div className="grid items-start gap-5 md:grid-cols-2">
        <ProfileChecklistCard />
        <AvailabilityCard />
      </div>
    </div>
  )
}
