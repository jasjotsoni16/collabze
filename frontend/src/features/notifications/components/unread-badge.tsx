import { cn } from '@/lib/utils'

/** The count on the Notifications link; hidden at zero, "99+" past that. */
export function UnreadBadge({ count, className }: { count: number | undefined; className?: string }) {
  if (!count) return null
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 font-mono text-[0.6875rem] font-medium text-primary-foreground',
        className,
      )}
      aria-hidden="true"
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}
