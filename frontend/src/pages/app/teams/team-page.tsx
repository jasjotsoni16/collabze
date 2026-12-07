import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, LogOut, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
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
import { UnreadMessages } from '@/features/chat/components/unread-messages'
import { useChatUnread } from '@/features/chat/api'
import { teamKeys, teamsApi, useTeam } from '@/features/teams/api'
import { cn } from '@/lib/utils'
import { useDocumentTitle } from '@/lib/use-document-title'
import type { TeamContext } from './team-context'

const tabClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    '-mb-px inline-flex h-10 items-center border-b-2 px-1 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
    isActive
      ? 'border-primary font-medium text-foreground'
      : 'border-transparent text-muted-foreground hover:text-foreground',
  )

/**
 * A team's frame: name, status, leave, and tabs (Chat, Tasks, Members, Activity). Members only; anyone else sees
 * "not available" (the server answers 404).
 */
export default function TeamPage({ now }: { now?: Date }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const team = useTeam(id)
  const unread = useChatUnread(team.isSuccess)
  useDocumentTitle(team.data?.name)
  const [confirmLeave, setConfirmLeave] = useState(false)

  const leave = useMutation({
    mutationFn: () => teamsApi.leave(id),
    onSuccess: () => {
      setConfirmLeave(false)
      void queryClient.invalidateQueries({ queryKey: teamKeys.all })
      void queryClient.invalidateQueries({ queryKey: ideaKeys.all })
      toast.success('You left the team. Your place is open for someone new.')
      navigate('/app/teams')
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
            <Button variant="outline" size="sm" onClick={() => setConfirmLeave(true)}>
              <LogOut data-icon="inline-start" strokeWidth={1.75} />
              Leave team
            </Button>
          )}
        </div>
      </div>

      <nav aria-label="Team sections" className="mt-8 flex gap-6 border-b border-border">
        <NavLink to={`/app/teams/${data.id}/chat`} className={tabClass}>
          Chat
          <UnreadMessages count={unread.data?.get(data.id)} className="ml-1.5" />
        </NavLink>
        <NavLink to={`/app/teams/${data.id}/tasks`} className={tabClass}>
          Tasks
        </NavLink>
        <NavLink to={`/app/teams/${data.id}/members`} className={tabClass}>
          Members
        </NavLink>
        <NavLink to={`/app/teams/${data.id}/activity`} className={tabClass}>
          Activity
        </NavLink>
      </nav>

      <div className="mt-6">
        <Outlet context={{ team: data, now } satisfies TeamContext} />
      </div>

      <Dialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave this team?</DialogTitle>
            <DialogDescription>
              Your place opens for someone new, and you lose access to the details. You can apply again later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" disabled={leave.isPending} onClick={() => leave.mutate()}>
              {leave.isPending ? 'Leaving…' : 'Leave team'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
