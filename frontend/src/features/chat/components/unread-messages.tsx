import { UnreadBadge } from '@/features/notifications/components/unread-badge'

/** Unread chat count for a team, with a label for screen readers; nothing at zero. */
export function UnreadMessages({ count, className }: { count: number | undefined; className?: string }) {
  if (!count) return null
  return (
    <>
      <UnreadBadge count={count} className={className} />
      <span className="sr-only">
        {count} unread {count === 1 ? 'message' : 'messages'}
      </span>
    </>
  )
}
