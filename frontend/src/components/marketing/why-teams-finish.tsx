import { CalendarDays, Clock, Globe } from 'lucide-react'
import { UserAvatar } from '@/components/common/user-avatar'
import { Container } from '@/components/layout/container'
import { Badge } from '@/components/ui/badge'
import { SectionHeading } from './section-heading'

function CommitmentFragment() {
  const rows = [
    { icon: Clock, label: 'Hours per week', value: '6' },
    { icon: CalendarDays, label: 'Duration', value: '8 weeks' },
    { icon: Globe, label: 'Timezones', value: 'UTC+4 – UTC+9' },
  ]
  return (
    <dl className="divide-y divide-border rounded-lg border border-border bg-card text-sm shadow-xs">
      {rows.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
          <dt className="flex items-center gap-2 text-muted-foreground">
            <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
            {label}
          </dt>
          <dd className="font-mono text-xs">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function InactivityFragment() {
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card text-sm shadow-xs">
      <li className="flex items-center gap-3 px-3.5 py-2.5">
        <UserAvatar name="Lin Zhou" size="sm" />
        <span className="flex-1">Lin Zhou</span>
        <span className="font-mono text-xs text-muted-foreground">active today</span>
      </li>
      <li className="flex items-center gap-3 px-3.5 py-2.5">
        <UserAvatar name="Sam Okafor" size="sm" />
        <span className="flex-1">Sam Okafor</span>
        <Badge variant="warning">inactive 8 days</Badge>
      </li>
    </ul>
  )
}

function ReputationFragment() {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-3 text-sm shadow-xs">
      <UserAvatar name="Dev Patel" size="md" />
      <div className="min-w-0">
        <p>Dev Patel</p>
        <p className="font-mono text-xs text-muted-foreground">
          <span className="text-success">3 shipped</span> · 0 abandoned
        </p>
      </div>
    </div>
  )
}

const points = [
  {
    title: 'Commitment is agreed up front',
    body: 'Every post and profile states hours per week, duration and timezone, so nobody joins a project they cannot keep up with.',
    fragment: <CommitmentFragment />,
  },
  {
    title: 'Ghosting is visible, and fixable',
    body: 'Members inactive for 7 days are flagged. The owner can reopen their role and bring someone new in without starting over.',
    fragment: <InactivityFragment />,
  },
  {
    title: 'Finishing builds your reputation',
    body: 'Shipped projects follow you to your profile. Owners can see who actually finishes before they accept.',
    fragment: <ReputationFragment />,
  },
]

export function WhyTeamsFinish() {
  return (
    <section aria-labelledby="why-title" className="border-y border-border bg-card py-24 sm:py-28">
      <Container className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <SectionHeading
          id="why-title"
          eyebrow="why teams finish here"
          title="Most teams don’t fail at forming. They fail in week three."
          description="Collabze is designed around the reasons side projects stall: unclear commitment, people who quietly disappear, and no reward for seeing it through."
          className="lg:sticky lg:top-28 lg:self-start"
        />
        <ol className="space-y-10">
          {points.map((point, index) => (
            <li key={point.title} className="grid gap-5 sm:grid-cols-[1fr_1fr] sm:items-center">
              <div>
                <p className="font-mono text-xs text-muted-foreground">{`0${index + 1}`}</p>
                <h3 className="mt-2 text-lg font-semibold tracking-tight">{point.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{point.body}</p>
              </div>
              <div aria-hidden="true">{point.fragment}</div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}
