import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { CalendarDays, Clock, Globe } from 'lucide-react'
import { UserAvatar } from '@/components/common/user-avatar'
import { Badge } from '@/components/ui/badge'
import { formatRelative, slotsLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import { timezoneWindowLabel, weeksLabel } from '../format'
import { ideaStageLabel, type Commitment, type IdeaSummary, type IdeaRole } from '../types'
import { IdeaStatusBadge } from './idea-status-badge'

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

type RoleRowData = Pick<IdeaRole, 'id' | 'title' | 'slots' | 'filled' | 'skills'> & { description?: string | null }

/** A role with its skills and open places; with `showDescription`, its one-line description too. */
export function RoleRow({ role, showDescription = false, action, className }: {
  role: RoleRowData
  showDescription?: boolean
  /** E.g. an Apply button, under the slot meter. */
  action?: ReactNode
  className?: string
}) {
  return (
    <li className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <p className="text-sm font-medium">{role.title}</p>
        {showDescription && role.description ? (
          <p className="mt-0.5 text-sm text-muted-foreground">{role.description}</p>
        ) : null}
        <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label={`Skills for ${role.title}`}>
          {role.skills.map((skill) => (
            <li key={skill.id}>
              <Badge variant="skill">{skill.name}</Badge>
            </li>
          ))}
        </ul>
      </div>
      {action ? (
        <div className="flex shrink-0 flex-col items-end gap-2.5">
          <SlotMeter filled={role.filled} slots={role.slots} className="pt-0.5" />
          {action}
        </div>
      ) : (
        <SlotMeter filled={role.filled} slots={role.slots} className="pt-0.5" />
      )}
    </li>
  )
}

export function CommitmentLine({ commitment, className }: { commitment: Commitment; className?: string }) {
  const items = [
    { icon: Clock, label: `${commitment.hoursPerWeek} h/week`, title: 'Expected hours per week' },
    { icon: CalendarDays, label: weeksLabel(commitment.durationWeeks), title: 'Planned duration' },
    { icon: Globe, label: timezoneWindowLabel(commitment), title: 'Preferred time zones' },
  ]
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5', className)} aria-label="Commitment">
      {items.map(({ icon: Icon, label, title }) => (
        <li key={title} className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground" title={title}>
          <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span className="sr-only">{title}: </span>
          {label}
        </li>
      ))}
    </ul>
  )
}

interface IdeaCardProps {
  idea: IdeaSummary
  /** Where the title links to; the whole card becomes clickable. Omit for static previews. */
  href?: string
  /** Primary action in the footer, e.g. an Apply button or link. */
  action?: ReactNode
  /** Clock used for "posted ... ago"; injectable for tests and static previews. */
  now?: Date
  /** Heading level of the title, so lists keep a correct outline. */
  headingLevel?: 'h2' | 'h3'
  className?: string
}

/** Public summary of an idea: pitch, owner, roles needed and commitment. */
export function IdeaCard({ idea, href, action, now, headingLevel = 'h3', className }: IdeaCardProps) {
  const Heading = headingLevel
  return (
    <article
      className={cn(
        'relative flex flex-col rounded-xl border border-border bg-card shadow-sm',
        href && 'transition-[border-color,box-shadow] hover:border-foreground/20 hover:shadow-md has-focus-visible:ring-2 has-focus-visible:ring-ring',
        className,
      )}
    >
      <div className="p-5 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-[0.625rem] tracking-wider uppercase">
              {ideaStageLabel[idea.stage]}
            </Badge>
            {idea.status !== 'OPEN' ? <IdeaStatusBadge status={idea.status} /> : null}
          </div>
          <time dateTime={idea.createdAt} className="font-mono text-xs text-muted-foreground">
            {formatRelative(idea.createdAt, now)}
          </time>
        </div>
        <Heading className="mt-3 text-lg leading-snug font-semibold tracking-tight text-pretty">
          {href ? (
            <Link to={href} className="outline-none after:absolute after:inset-0 after:rounded-xl after:content-['']">
              {idea.title}
            </Link>
          ) : (
            idea.title
          )}
        </Heading>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{idea.summary}</p>
        <div className="mt-4 flex items-center gap-2.5">
          <UserAvatar name={idea.owner.displayName} src={idea.owner.avatarUrl} size="sm" />
          <p className="min-w-0 text-sm">
            <span className="font-medium">{idea.owner.displayName}</span>
            <span className="text-muted-foreground"> brings </span>
            <span className="font-mono text-xs text-foreground/80">
              {idea.owner.strengths.map((skill) => skill.name).join(' · ')}
            </span>
          </p>
        </div>
      </div>

      <div className="flex-1 border-t border-border px-5 py-4">
        <p className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Roles needed</p>
        <ul className="mt-3 space-y-3.5">
          {idea.roles.map((role) => (
            <RoleRow key={role.id} role={role} />
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-border bg-secondary/50 px-5 py-3.5">
        <CommitmentLine commitment={idea.commitment} />
        {/* Above the stretched title link, so the action stays clickable. */}
        {action ? <div className="relative z-10 ml-auto">{action}</div> : null}
      </div>
    </article>
  )
}
