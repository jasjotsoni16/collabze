import { Link } from 'react-router'
import {
  Archive,
  CircleCheck,
  CircleX,
  Crown,
  ListChecks,
  PartyPopper,
  Send,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'
import { UserAvatar } from '@/components/common/user-avatar'
import { formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import { describeNotification } from '../describe'
import type { AppNotification, NotificationType } from '../types'

const icons: Record<NotificationType, LucideIcon> = {
  APPLICATION_RECEIVED: Send,
  APPLICATION_ACCEPTED: CircleCheck,
  APPLICATION_DECLINED: CircleX,
  MEMBER_JOINED: UserPlus,
  MEMBER_LEFT: UserMinus,
  REMOVED_FROM_TEAM: UserMinus,
  OWNERSHIP_RECEIVED: Crown,
  IDEA_SHIPPED: PartyPopper,
  IDEA_CLOSED: Archive,
  TASK_ASSIGNED: ListChecks,
}

interface NotificationItemProps {
  notification: AppNotification
  now?: Date
  /** Called before following the link, e.g. to mark it read. */
  onOpen?: (notification: AppNotification) => void
  compact?: boolean
}

/** One row: who, what, when; unread ones carry a dot and stronger text. Renders an `<li>`. */
export function NotificationItem({ notification, now, onOpen, compact = false }: NotificationItemProps) {
  const { segments, href } = describeNotification(notification)
  const Icon = icons[notification.type]
  const { actor, read } = notification
  return (
    <li>
      <Link
        to={href}
        onClick={() => onOpen?.(notification)}
        className={cn(
          'flex items-start gap-3 px-5 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset',
          compact ? 'py-3' : 'py-4',
        )}
      >
        <span className="relative shrink-0">
          <UserAvatar name={actor?.displayName ?? '?'} src={actor?.avatarUrl ?? null} />
          <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border border-border bg-card">
            <Icon className="size-3 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block text-sm', read ? 'text-muted-foreground' : 'text-foreground')}>
            {segments.map((segment, index) =>
              typeof segment === 'string' ? (
                <span key={index}>{segment}</span>
              ) : (
                <span key={index} className="font-medium text-foreground">
                  {segment.strong}
                </span>
              ),
            )}
          </span>
          <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
            {formatRelative(notification.createdAt, now)}
          </span>
        </span>
        {read ? null : (
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" role="img" aria-label="Unread" />
        )}
      </Link>
    </li>
  )
}
