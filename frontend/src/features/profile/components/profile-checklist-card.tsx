import { Link } from 'react-router'
import { ArrowRight, Check, Circle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentUser } from '@/features/auth/use-session'
import { cn } from '@/lib/utils'
import { useMyProfile } from '../api'
import { profileChecklist } from '../completeness'

/** Dashboard card: what is still missing from the profile, each item linking to where it is fixed. */
export function ProfileChecklistCard() {
  const user = useCurrentUser()
  const profile = useMyProfile()

  if (profile.isPending) return <Skeleton className="h-64 rounded-xl" aria-label="Loading profile" />
  // The card is a nudge, not essential: if it cannot load, the dashboard simply goes without it.
  if (profile.isError) return null

  const items = profileChecklist(profile.data)
  const done = items.filter((item) => item.done).length
  const complete = done === items.length

  return (
    <section aria-labelledby="profile-card-title" className="rounded-xl border border-border bg-card shadow-xs">
      <div className="flex items-center justify-between gap-4 px-5 pt-5">
        <h2 id="profile-card-title" className="text-base font-semibold tracking-tight">
          Your profile
        </h2>
        <Button asChild variant="outline" size="sm">
          <Link to={`/app/profile/${user.username}`}>View</Link>
        </Button>
      </div>
      <p className="px-5 pt-1.5 text-sm text-muted-foreground">
        {complete ? 'Complete. Owners see everything they need when you apply.' : 'Owners look at it before accepting you.'}
      </p>
      <div className="mt-4 flex items-center gap-3 px-5">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-label="Profile completeness"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={done}
        >
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(done / items.length) * 100}%` }} />
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {done}/{items.length}
        </span>
      </div>
      <ul className="mt-4 divide-y divide-border border-t border-border text-sm">
        {items.map((item) => (
          <li key={item.id}>
            {item.done ? (
              <div className="flex items-center gap-2.5 px-5 py-2.5 text-muted-foreground">
                <Check className="size-4 text-success" strokeWidth={2} aria-hidden="true" />
                <span className="line-through decoration-border">{item.label}</span>
                <span className="sr-only">(done)</span>
              </div>
            ) : (
              <Link
                to={item.href}
                className={cn(
                  'group flex items-center gap-2.5 px-5 py-2.5 transition-colors hover:bg-accent',
                  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset',
                )}
              >
                <Circle className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                <ArrowRight
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
