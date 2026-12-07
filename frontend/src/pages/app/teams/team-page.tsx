import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, LogOut, UserMinus, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { UserAvatar } from '@/components/common/user-avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ideaKeys } from '@/features/ideas/api'
import { IdeaStatusBadge } from '@/features/ideas/components/idea-status-badge'
import { teamKeys, teamsApi, useTeam } from '@/features/teams/api'
import type { TeamMember } from '@/features/teams/types'
import { useCurrentUser } from '@/features/auth/use-session'
import { formatRelative } from '@/lib/format'
import { useDocumentTitle } from '@/lib/use-document-title'

type Pending = { kind: 'leave' } | { kind: 'remove'; member: TeamMember }

/** A team's home: who is on it, in which role, and who has gone quiet. Members only (404 otherwise). */
export default function TeamPage({ now }: { now?: Date }) {
  const { id = '' } = useParams()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const team = useTeam(id)
  useDocumentTitle(team.data?.name)
  const [pending, setPending] = useState<Pending | null>(null)

  const act = useMutation({
    mutationFn: (action: Pending) =>
      action.kind === 'leave' ? teamsApi.leave(id) : teamsApi.remove(id, action.member.userId),
    onSuccess: (_, action) => {
      setPending(null)
      void queryClient.invalidateQueries({ queryKey: teamKeys.all })
      void queryClient.invalidateQueries({ queryKey: ideaKeys.all })
      if (action.kind === 'leave') {
        toast.success('You left the team. Your place is open for someone new.')
        navigate('/app/teams')
      } else {
        toast.success(`${action.member.displayName} was removed. Their place is open again.`)
      }
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  if (team.isPending) return <ListSkeleton rows={3} />
  if (team.isError) {
    const error = toApiError(team.error)
    return error.status === 404 || error.status === 400 ? (
      <EmptyState
        icon={UsersRound}
        title="This team is not available"
        description="It does not exist, or you are not a member."
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/app/teams">My teams</Link>
          </Button>
        }
      />
    ) : (
      <ErrorState message={error.message} onRetry={() => void team.refetch()} />
    )
  }

  const data = team.data
  const inactive = data.members.filter((member) => member.inactive).length
  return (
    <div>
      <p className="font-mono text-xs text-muted-foreground">// team</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-balance">{data.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <IdeaStatusBadge status={data.ideaStatus} />
            <span className="font-mono text-xs text-muted-foreground">
              {data.members.length} {data.members.length === 1 ? 'member' : 'members'}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={`/ideas/${data.ideaId}`}>
              Idea page
              <ArrowUpRight data-icon="inline-end" strokeWidth={1.75} />
            </Link>
          </Button>
          {data.viewer.isOwner ? null : (
            <Button variant="outline" size="sm" onClick={() => setPending({ kind: 'leave' })}>
              <LogOut data-icon="inline-start" strokeWidth={1.75} />
              Leave team
            </Button>
          )}
        </div>
      </div>

      <section aria-labelledby="members-title" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="members-title" className="text-base font-semibold tracking-tight">
            Members
          </h2>
          {inactive > 0 ? (
            <p className="text-xs text-muted-foreground">
              {inactive === 1 ? '1 member has' : `${inactive} members have`} not been active for 7 days.
            </p>
          ) : null}
        </div>
        <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card shadow-xs">
          {data.members.map((member) => (
            <li key={member.userId} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
              <Link
                to={`/app/profile/${member.username}`}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <UserAvatar name={member.displayName} src={member.avatarUrl} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium hover:underline">
                      {member.displayName}
                      {member.userId === me.id ? <span className="text-muted-foreground"> (you)</span> : null}
                    </span>
                    {member.teamRole === 'OWNER' ? <Badge variant="outline">Owner</Badge> : null}
                    {member.inactive ? <Badge variant="warning">Inactive</Badge> : null}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-xs text-muted-foreground">
                    {member.roleTitle} · joined {formatRelative(member.joinedAt, now)}
                  </span>
                </span>
              </Link>
              {data.viewer.isOwner && member.teamRole !== 'OWNER' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${member.displayName}`}
                  onClick={() => setPending({ kind: 'remove', member })}
                >
                  <UserMinus data-icon="inline-start" strokeWidth={1.75} />
                  Remove
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <Dialog open={pending !== null} onOpenChange={(open) => (open ? null : setPending(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pending?.kind === 'remove' ? `Remove ${pending.member.displayName}?` : 'Leave this team?'}
            </DialogTitle>
            <DialogDescription>
              {pending?.kind === 'remove'
                ? `Their place as ${pending.member.roleTitle} opens again, and they lose access to the team.`
                : 'Your place opens for someone new, and you lose access to the details. You can apply again later.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={act.isPending}
              onClick={() => (pending ? act.mutate(pending) : undefined)}
            >
              {act.isPending ? 'Working…' : pending?.kind === 'remove' ? 'Remove' : 'Leave team'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
