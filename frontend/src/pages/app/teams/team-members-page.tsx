import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Crown, MoreHorizontal, UserMinus } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useCurrentUser } from '@/features/auth/use-session'
import { ideaKeys } from '@/features/ideas/api'
import { teamKeys, teamsApi } from '@/features/teams/api'
import type { TeamMember } from '@/features/teams/types'
import { formatRelative } from '@/lib/format'
import { useTeamContext } from './team-context'

type Pending = { kind: 'remove' | 'transfer'; member: TeamMember }

const copy = {
  remove: {
    title: (name: string) => `Remove ${name}?`,
    description: (member: TeamMember) =>
      `Their place as ${member.roleTitle} opens again, and they lose access to the team.`,
    confirm: 'Remove',
  },
  transfer: {
    title: (name: string) => `Make ${name} the owner?`,
    description: (member: TeamMember) =>
      `${member.displayName} takes over the idea: editing it, answering applications and managing the team. You stay on as a member, and only they can hand it back.`,
    confirm: 'Make owner',
  },
} as const

/** Who is on the team, in which role, and who has gone quiet; the owner manages members here. */
export default function TeamMembersPage() {
  const { team, now } = useTeamContext()
  const { id = '' } = useParams()
  const me = useCurrentUser()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<Pending | null>(null)
  const inactive = team.members.filter((member) => member.inactive).length

  const act = useMutation({
    mutationFn: (action: Pending) =>
      action.kind === 'remove'
        ? teamsApi.remove(id, action.member.userId)
        : teamsApi.transfer(id, action.member.userId).then((updated) => {
            queryClient.setQueryData(teamKeys.detail(id), updated)
          }),
    onSuccess: (_, action) => {
      setPending(null)
      void queryClient.invalidateQueries({ queryKey: teamKeys.all })
      void queryClient.invalidateQueries({ queryKey: ideaKeys.all })
      toast.success(
        action.kind === 'remove'
          ? `${action.member.displayName} was removed. Their place is open again.`
          : `${action.member.displayName} owns the idea now.`,
      )
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  return (
    <section aria-labelledby="members-title">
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
        {team.members.map((member) => (
          <li key={member.userId} className="flex items-center gap-4 px-5 py-4">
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
            {team.viewer.isOwner && member.teamRole !== 'OWNER' ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Manage ${member.displayName}`}>
                    <MoreHorizontal strokeWidth={1.75} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onSelect={() => setPending({ kind: 'transfer', member })}>
                    <Crown strokeWidth={1.75} aria-hidden="true" />
                    Make owner
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onSelect={() => setPending({ kind: 'remove', member })}>
                    <UserMinus strokeWidth={1.75} aria-hidden="true" />
                    Remove from team
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </li>
        ))}
      </ul>

      <Dialog open={pending !== null} onOpenChange={(open) => (open ? null : setPending(null))}>
        <DialogContent>
          {pending ? (
            <>
              <DialogHeader>
                <DialogTitle>{copy[pending.kind].title(pending.member.displayName)}</DialogTitle>
                <DialogDescription>{copy[pending.kind].description(pending.member)}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button
                  variant={pending.kind === 'remove' ? 'destructive' : 'default'}
                  disabled={act.isPending}
                  onClick={() => act.mutate(pending)}
                >
                  {act.isPending ? 'Working…' : copy[pending.kind].confirm}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  )
}
