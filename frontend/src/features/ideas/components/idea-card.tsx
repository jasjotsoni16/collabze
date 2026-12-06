import type { ReactNode } from 'react'
import { CalendarDays, Clock, Globe } from 'lucide-react'
import { UserAvatar } from '@/components/common/user-avatar'
import { Badge } from '@/components/ui/badge'
import { formatRelative, slotsLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ideaStageLabel, type Commitment, type IdeaSummary, type RoleNeed } from '../types'

/** Filled slots as solid squares, open slots as outlines: readable at a glance, no colour needed. */
export function SlotMeter({ filled, slots, className }: { filled: number; slots: number; className?: string }) {
  return (
    <div className={cn('flex shrink-0 items-center gap-2', className)}>
      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: slots }, (_, index) => (
          <span
            key={index}
            className={cn(
              'size-2.5 rounded-[3px] border',
              index < filled ? 'border-primary bg-primary' : 'border-input bg-card',
            )}
          />
        ))}
      </span>
      <span className="font-mono text-xs text-muted-foreground">
        <span className="sr-only">{`${filled} of ${slots} slots filled, `}</span>
        {slotsLabel(filled, slots)}
      </span>
    </div>
  )
}

export function RoleRow({ role }: { role: RoleNeed }) {
  return (
    <li className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{role.title}</p>
        <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label={`Skills for ${role.title}`}>
          {role.skills.map((skill) => (
            <li key={skill}>
              <Badge variant="skill">{skill}</Badge>
            </li>
          ))}
        </ul>
      </div>
      <SlotMeter filled={role.filled} slots={role.slots} className="pt-0.5" />
    </li>
  )
}

export function CommitmentLine({ commitment, className }: { commitment: Commitment; className?: string }) {
  const items = [
    { icon: Clock, label: `${commitment.hoursPerWeek} h/week`, title: 'Expected hours per week' },
    { icon: CalendarDays, label: `${commitment.durationWeeks} weeks`, title: 'Planned duration' },
    { icon: Globe, label: commitment.timezoneRange, title: 'Preferred timezones' },
  ]
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5', className)} aria-label="Commitment">
      {items.map(({ icon: Icon, label, title }) => (
        <li key={title} className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground" title={title}>
          <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  )
}

interface IdeaCardProps {
  idea: IdeaSummary
  /** Primary action in the footer, e.g. an Apply button or link. */
  action?: ReactNode
  /** Clock used for "posted ... ago"; injectable for tests and static previews. */
  now?: Date
  className?: string
}

/** Public summary of an idea: pitch, owner, roles needed and commitment. */
export function IdeaCard({ idea, action, now, className }: IdeaCardProps) {
  return (
    <article className={cn('rounded-xl border border-border bg-card shadow-sm', className)}>
      <div className="p-5 pb-4">
        <div className="flex items-center justify-between gap-3">
          <Badge variant="outline" className="font-mono text-[0.625rem] tracking-wider uppercase">
            {ideaStageLabel[idea.stage]}
          </Badge>
          <time dateTime={idea.createdAt} className="font-mono text-xs text-muted-foreground">
            {formatRelative(idea.createdAt, now)}
          </time>
        </div>
        <h3 className="mt-3 text-lg leading-snug font-semibold tracking-tight">{idea.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{idea.summary}</p>
        <div className="mt-4 flex items-center gap-2.5">
          <UserAvatar name={idea.owner.displayName} size="sm" />
          <p className="text-sm">
            <span className="font-medium">{idea.owner.displayName}</span>
            <span className="text-muted-foreground"> brings </span>
            <span className="font-mono text-xs text-foreground/80">{idea.owner.strengths.join(' · ')}</span>
          </p>
        </div>
      </div>

      <div className="border-t border-border px-5 py-4">
        <p className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Roles needed</p>
        <ul className="mt-3 space-y-3.5">
          {idea.roles.map((role) => (
            <RoleRow key={role.id} role={role} />
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-border bg-secondary/50 px-5 py-3.5">
        <CommitmentLine commitment={idea.commitment} />
        {action ? <div className="ml-auto">{action}</div> : null}
      </div>
    </article>
  )
}
