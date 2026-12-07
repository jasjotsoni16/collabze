import { Bell, CheckCheck } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from '@/features/notifications/api'
import { NotificationItem } from '@/features/notifications/components/notification-item'
import type { AppNotification } from '@/features/notifications/types'
import { useDocumentTitle } from '@/lib/use-document-title'

/** Everything that happened around my ideas, applications and teams, newest first. */
export default function NotificationsPage({ now }: { now?: Date }) {
  useDocumentTitle('Notifications')
  const list = useNotifications()
  const unread = useUnreadCount()
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()
  const items = list.data?.pages.flatMap((page) => page.items) ?? []

  const open = (notification: AppNotification) => {
    if (!notification.read) markRead.mutate(notification.id)
  }

  return (
    <div>
      <p className="font-mono text-xs text-muted-foreground">// notifications</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {unread.data ? `${unread.data} unread` : 'You are all caught up.'}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={!unread.data || markAll.isPending}
          onClick={() =>
            markAll.mutate(undefined, { onError: (error) => toast.error(toApiError(error).message) })
          }
        >
          <CheckCheck data-icon="inline-start" strokeWidth={1.75} />
          Mark all as read
        </Button>
      </div>

      <div className="mt-8">
        {list.isPending ? (
          <ListSkeleton rows={4} />
        ) : list.isError ? (
          <ErrorState message={toApiError(list.error).message} onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="Nothing here yet"
            description="You hear here when someone applies to your idea, answers your application or joins your team."
          />
        ) : (
          <>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs">
              {items.map((notification) => (
                <NotificationItem key={notification.id} notification={notification} now={now} onOpen={open} />
              ))}
            </ul>
            {list.hasNextPage ? (
              <div className="mt-4 flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                >
                  {list.isFetchingNextPage ? 'Loading…' : 'Show older'}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
