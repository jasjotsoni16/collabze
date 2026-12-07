import {
  Activity,
  Archive,
  ArrowRightLeft,
  CirclePlus,
  Crown,
  Hammer,
  ListChecks,
  Megaphone,
  PartyPopper,
  RotateCcw,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { ideaStatusLabel, type IdeaStatus } from '@/features/ideas/types'
import { STATUS_LABELS } from '@/features/tasks/types'
import { useTeamActivity } from '@/features/teams/api'
import type { ActivityEvent } from '@/features/teams/types'
import { formatRelative } from '@/lib/format'
import { useTeamContext } from './team-context'

const statusIcons: Partial<Record<IdeaStatus, LucideIcon>> = {
  IN_PROGRESS: Hammer,
  TEAM_FORMING: Megaphone,
  SHIPPED: PartyPopper,
  ABANDONED: Archive,
  OPEN: RotateCcw,
}

function statusSentence(to: IdeaStatus | undefined): string {
  switch (to) {
    case 'IN_PROGRESS':
      return 'stopped recruiting; the team is building'
    case 'TEAM_FORMING':
      return 'started recruiting again'
    case 'SHIPPED':
      return 'marked the idea as shipped'
    case 'ABANDONED':
      return 'closed the idea'
    case 'OPEN':
      return 'reopened the idea'
    default:
      return `moved the idea to ${to ? ideaStatusLabel[to] : 'another status'}`
  }
}

/** Icon and sentence (after the actor's name) for one entry. */
function describe(event: ActivityEvent): { icon: LucideIcon; text: string } {
  const subject = event.subject?.displayName ?? 'a former member'
  const role = event.payload.roleTitle
  const taskName = `#${event.payload.number ?? '?'} “${event.payload.title ?? 'a task'}”`
  switch (event.type) {
    case 'MEMBER_JOINED':
      return { icon: UserPlus, text: role ? `joined as ${role}` : 'joined' }
    case 'MEMBER_LEFT':
      return { icon: UserMinus, text: 'left the team' }
    case 'MEMBER_REMOVED':
      return { icon: UserMinus, text: `removed ${subject}` }
    case 'OWNERSHIP_TRANSFERRED':
      return { icon: Crown, text: `made ${subject} the owner` }
    case 'STATUS_CHANGED': {
      const to = event.payload.to
      return { icon: (to && statusIcons[to]) || Activity, text: statusSentence(to) }
    }
    case 'TASK_CREATED':
      return {
        icon: CirclePlus,
        text: !event.subject
          ? `added ${taskName}`
          : event.subject.id === event.actor?.id
            ? `added ${taskName} and took it`
            : `added ${taskName} for ${subject}`,
      }
    case 'TASK_ASSIGNED':
      return {
        icon: ListChecks,
        text: event.subject && event.subject.id === event.actor?.id ? `took ${taskName}` : `assigned ${taskName} to ${subject}`,
      }
    case 'TASK_STATUS_CHANGED': {
      const to = event.payload.toColumn
      return {
        icon: to === 'DONE' ? PartyPopper : ArrowRightLeft,
        text: to === 'DONE' ? `finished ${taskName}` : `moved ${taskName} to ${to ? STATUS_LABELS[to] : 'another column'}`,
      }
    }
    case 'TASK_DELETED':
      return { icon: Trash2, text: `deleted ${taskName}` }
  }
}

/** The team's shared log: who joined, left, took over, and where the idea stands. Members only. */
export default function TeamActivityPage() {
  const { team, now } = useTeamContext()
  const activity = useTeamActivity(team.id)
  const events = activity.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <section aria-labelledby="activity-title">
      <h2 id="activity-title" className="text-base font-semibold tracking-tight">
        Activity
      </h2>
      <div className="mt-3">
        {activity.isPending ? (
          <ListSkeleton rows={3} />
        ) : activity.isError ? (
          <ErrorState message={toApiError(activity.error).message} onRetry={() => void activity.refetch()} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No activity yet"
            description="Joins, departures and status changes show up here for the whole team."
          />
        ) : (
          <>
            <ol className="relative space-y-5 border-l border-border pl-6">
              {events.map((event) => {
                const { icon: Icon, text } = describe(event)
                return (
                  <li key={event.id} className="relative">
                    <span className="absolute top-0.5 -left-[2.0625rem] grid size-5 place-items-center rounded-full border border-border bg-card">
                      <Icon className="size-3 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <p className="text-sm">
                      <span className="font-medium">{event.actor?.displayName ?? 'A former member'}</span>{' '}
                      <span className="text-muted-foreground">{text}</span>
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {formatRelative(event.createdAt, now)}
                    </p>
                  </li>
                )
              })}
            </ol>
            {activity.hasNextPage ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-6"
                disabled={activity.isFetchingNextPage}
                onClick={() => void activity.fetchNextPage()}
              >
                {activity.isFetchingNextPage ? 'Loading…' : 'Show older'}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </section>
  )
}
