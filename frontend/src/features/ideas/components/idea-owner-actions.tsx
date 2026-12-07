import { useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Archive, Hammer, Megaphone, MoreHorizontal, PartyPopper, Pencil, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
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
import { ideaKeys, ideasApi } from '../api'
import { isClosed, isRecruiting, type IdeaDetail } from '../types'

type StatusMove = 'IN_PROGRESS' | 'TEAM_FORMING' | 'SHIPPED'

const moveMessages: Record<StatusMove, string> = {
  IN_PROGRESS: 'Recruiting paused. The idea is off Explore while the team builds.',
  TEAM_FORMING: 'Recruiting again. The idea is back on Explore.',
  SHIPPED: 'Shipped! Everyone on the team gets the credit on their profile.',
}

/** Edit, close and reopen, for the idea's owner. */
export function IdeaOwnerActions({ idea }: { idea: IdeaDetail }) {
  const queryClient = useQueryClient()
  const [confirmClose, setConfirmClose] = useState(false)
  const [confirmShip, setConfirmShip] = useState(false)

  const onSaved = (saved: IdeaDetail) => {
    queryClient.setQueryData(ideaKeys.detail(saved.id), saved)
    void queryClient.invalidateQueries({ queryKey: ideaKeys.all, refetchType: 'none' })
  }
  const close = useMutation({
    mutationFn: () => ideasApi.close(idea.id),
    onSuccess: (saved) => {
      onSaved(saved)
      setConfirmClose(false)
      toast.success('Idea closed. It no longer appears on Explore.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })
  const reopen = useMutation({
    mutationFn: () => ideasApi.reopen(idea.id),
    onSuccess: (saved) => {
      onSaved(saved)
      toast.success('Idea reopened. It is back on Explore.')
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  const move = useMutation({
    mutationFn: (status: StatusMove) => ideasApi.changeStatus(idea.id, status),
    onSuccess: (saved, status) => {
      onSaved(saved)
      setConfirmShip(false)
      toast.success(moveMessages[status])
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  if (isClosed(idea.status)) {
    return idea.status === 'ABANDONED' ? (
      <Button variant="outline" size="sm" disabled={reopen.isPending} onClick={() => reopen.mutate()}>
        <RotateCcw data-icon="inline-start" strokeWidth={1.75} />
        {reopen.isPending ? 'Reopening…' : 'Reopen'}
      </Button>
    ) : null
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" size="sm">
        <Link to={`/app/ideas/${idea.id}/edit`}>
          <Pencil data-icon="inline-start" strokeWidth={1.75} />
          Edit
        </Link>
      </Button>
      <Button variant="outline" size="sm" onClick={() => setConfirmClose(true)}>
        <Archive data-icon="inline-start" strokeWidth={1.75} />
        Close idea
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon-sm" aria-label="More status options" disabled={move.isPending}>
            <MoreHorizontal strokeWidth={1.75} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {isRecruiting(idea.status) ? (
            <DropdownMenuItem onSelect={() => move.mutate('IN_PROGRESS')}>
              <Hammer strokeWidth={1.75} aria-hidden="true" />
              Stop recruiting, start building
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => move.mutate('TEAM_FORMING')}>
              <Megaphone strokeWidth={1.75} aria-hidden="true" />
              Recruit again
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setConfirmShip(true)}>
            <PartyPopper strokeWidth={1.75} aria-hidden="true" />
            Mark as shipped
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={confirmShip} onOpenChange={setConfirmShip}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark this idea as shipped?</DialogTitle>
            <DialogDescription>
              It stops recruiting for good and shows as shipped on every member&apos;s profile. This cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Not yet</Button>
            </DialogClose>
            <Button disabled={move.isPending} onClick={() => move.mutate('SHIPPED')}>
              {move.isPending ? 'Saving…' : 'Mark as shipped'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={confirmClose} onOpenChange={setConfirmClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close this idea?</DialogTitle>
            <DialogDescription>
              It disappears from Explore and stops taking applications. You can reopen it later from My ideas.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep it open</Button>
            </DialogClose>
            <Button variant="destructive" disabled={close.isPending} onClick={() => close.mutate()}>
              {close.isPending ? 'Closing…' : 'Close idea'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
