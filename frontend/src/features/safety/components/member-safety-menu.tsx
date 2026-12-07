import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Ban, Flag, MoreHorizontal, ShieldCheck } from 'lucide-react'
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
import { safetyApi, safetyKeys, useMyBlocks } from '../api'
import type { ReportTarget } from '../types'
import { ReportDialog } from './report-dialog'

interface MemberSafetyMenuProps {
  person: { id: string; displayName: string }
}

/** "More" menu on someone else's profile: report them, block or unblock them. */
export function MemberSafetyMenu({ person }: MemberSafetyMenuProps) {
  const queryClient = useQueryClient()
  const blocks = useMyBlocks()
  const [reporting, setReporting] = useState<ReportTarget | null>(null)
  const [confirmBlock, setConfirmBlock] = useState(false)
  const blocked = blocks.data?.some((entry) => entry.id === person.id) ?? false

  const change = async (block: boolean) => {
    try {
      await (block ? safetyApi.block(person.id) : safetyApi.unblock(person.id))
      await queryClient.invalidateQueries({ queryKey: safetyKeys.blocks() })
      toast.success(block ? `You blocked ${person.displayName}.` : `You unblocked ${person.displayName}.`)
      setConfirmBlock(false)
    } catch (error) {
      toast.error(toApiError(error).message)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon-sm" aria-label={`More actions for ${person.displayName}`}>
            <MoreHorizontal strokeWidth={1.75} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={() => setReporting({ type: 'USER', id: person.id, label: person.displayName })}>
            <Flag strokeWidth={1.75} aria-hidden="true" />
            Report
          </DropdownMenuItem>
          {blocked ? (
            <DropdownMenuItem onSelect={() => void change(false)}>
              <ShieldCheck strokeWidth={1.75} aria-hidden="true" />
              Unblock
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmBlock(true)} disabled={blocks.isPending}>
              <Ban strokeWidth={1.75} aria-hidden="true" />
              Block
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ReportDialog target={reporting} onClose={() => setReporting(null)} />

      <Dialog open={confirmBlock} onOpenChange={setConfirmBlock}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Block {person.displayName}?</DialogTitle>
            <DialogDescription>
              Neither of you will be able to apply to the other&apos;s ideas. They are not told. You can unblock
              them any time in Settings.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void change(true)}>
              Block
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
