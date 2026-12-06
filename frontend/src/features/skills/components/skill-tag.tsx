import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { LEVEL_LABELS, LEVELS, type SkillLevel } from '../types'

/** Three short bars, filled up to the level: readable at a glance, like a signal meter. */
export function SkillLevelMeter({ level, className }: { level: SkillLevel; className?: string }) {
  const filled = LEVELS.indexOf(level) + 1
  return (
    <span aria-hidden="true" className={cn('inline-flex items-end gap-0.5', className)}>
      {LEVELS.map((step, index) => (
        <span
          key={step}
          className={cn(
            'w-[3px] rounded-[1px]',
            index === 0 ? 'h-1.5' : index === 1 ? 'h-2' : 'h-2.5',
            index < filled ? 'bg-primary' : 'bg-border',
          )}
        />
      ))}
    </span>
  )
}

/** A skill as a monospace tag; with a level, adds the meter and spells the level out for screen readers. */
export function SkillTag({ name, level, className }: { name: string; level?: SkillLevel; className?: string }) {
  return (
    <Badge variant="skill" className={cn('h-7 gap-1.5 px-2.5 text-xs', className)}>
      {name}
      {level ? (
        <>
          <SkillLevelMeter level={level} />
          <span className="sr-only">({LEVEL_LABELS[level]})</span>
        </>
      ) : null}
    </Badge>
  )
}
