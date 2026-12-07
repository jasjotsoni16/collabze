import { useState } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { ErrorState } from '@/components/common/states'
import { UserAvatar } from '@/components/common/user-avatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRelative } from '@/lib/format'
import { safetyApi, safetyKeys, useMyBlocks } from '../api'

/** Settings: the people I blocked, each with Unblock. */
export function BlockedList({ now }: { now?: Date }) {
  const queryClient = useQueryClient()
  const blocks = useMyBlocks()
  const [busy, setBusy] = useState<string | null>(null)

  if (blocks.isPending) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    )
  }
  if (blocks.isError) {
    return <ErrorState message={toApiError(blocks.error).message} onRetry={() => void blocks.refetch()} />
  }
  if (blocks.data.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-card px-4 py-5 text-sm text-muted-foreground">
        You haven&apos;t blocked anyone. You can block someone from the menu on their profile.
      </p>
    )
  }

  const unblock = async (id: string, name: string) => {
    setBusy(id)
    try {
      await safetyApi.unblock(id)
      await queryClient.invalidateQueries({ queryKey: safetyKeys.blocks() })
      toast.success(`You unblocked ${name}.`)
    } catch (error) {
      toast.error(toApiError(error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <ul aria-label="Blocked people" className="divide-y divide-border rounded-xl border border-border bg-card shadow-xs">
      {blocks.data.map((person) => (
        <li key={person.id} className="flex items-center gap-3 px-4 py-3">
          <UserAvatar name={person.displayName} src={person.avatarUrl} size="sm" />
          <div className="min-w-0 flex-1">
            <Link
              to={`/app/profile/${encodeURIComponent(person.username)}`}
              className="block truncate text-sm font-medium hover:underline focus-visible:underline focus-visible:outline-none"
            >
              {person.displayName}
            </Link>
            <p className="truncate font-mono text-xs text-muted-foreground">
              Blocked {formatRelative(person.blockedAt, now)}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={busy === person.id}
            onClick={() => void unblock(person.id, person.displayName)}
            aria-label={`Unblock ${person.displayName}`}
          >
            Unblock
          </Button>
        </li>
      ))}
    </ul>
  )
}
