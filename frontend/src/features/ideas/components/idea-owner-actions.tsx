import { useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Archive, Pencil, RotateCcw } from 'lucide-react'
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
import { ideaKeys, ideasApi } from '../api'
import { isClosed, type IdeaDetail } from '../types'

/** Edit, close and reopen, for the idea's owner. */
export function IdeaOwnerActions({ idea }: { idea: IdeaDetail }) {
  const queryClient = useQueryClient()
  const [confirmClose, setConfirmClose] = useState(false)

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
