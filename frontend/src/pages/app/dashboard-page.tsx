import { useState } from 'react'
import { Link } from 'react-router'
import { Clock, Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCurrentUser } from '@/features/auth/use-session'
import { ProfileChecklistCard } from '@/features/profile/components/profile-checklist-card'
import { utcOffsetLabel } from '@/lib/timezones'

function greeting(hour: number): string {
  if (hour < 5) return 'Working late'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function DashboardPage() {
  const user = useCurrentUser()
  const firstName = user.displayName.split(/\s+/)[0]
  const [hour] = useState(() => new Date().getHours())

  return (
    <div>
      <p className="font-mono text-xs text-muted-foreground">// dashboard</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
        {greeting(hour)}, {firstName}
      </h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
        This is your home base. Your teams, applications and ideas will gather here.
      </p>

      <div className="mt-10 grid items-start gap-5 md:grid-cols-2">
        <ProfileChecklistCard />
        <section aria-labelledby="availability-title">
          <div className="rounded-xl border border-border bg-card shadow-xs">
            <div className="flex items-center justify-between gap-4 px-5 pt-5">
              <h2 id="availability-title" className="text-base font-semibold tracking-tight">
                Your availability
              </h2>
              <Button asChild variant="outline" size="sm">
                <Link to="/app/settings#availability">Edit</Link>
              </Button>
            </div>
            <p className="px-5 pt-1.5 text-sm text-muted-foreground">What idea owners see when you apply.</p>
            <dl className="mt-4 divide-y divide-border border-t border-border text-sm">
              <div className="flex items-center justify-between gap-4 px-5 py-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  Hours per week
                </dt>
                <dd className="font-mono text-xs">{user.hoursPerWeek ?? '—'} h</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-3">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Globe className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  Time zone
                </dt>
                <dd className="truncate font-mono text-xs">
                  {user.timezone ? `${user.timezone.replaceAll('_', ' ')} · ${utcOffsetLabel(user.timezone)}` : '—'}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  )
}
