import { useMemo, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { CATEGORY_LABELS, type Skill, type SkillCategory } from '../types'

interface SkillMultiSelectProps {
  /** The full curated list (from `useSkills`). */
  skills: Skill[]
  /** Chosen skill ids, in the order they were picked. */
  value: string[]
  onChange: (next: string[]) => void
  /** Most skills allowed; the list stops adding at the limit. */
  max: number
  /** Label of the add button, e.g. "Add skill". */
  addLabel?: string
  /** Accessible name of the group, e.g. "Skills for Backend developer". */
  label: string
  /** Id given to the add button, so a FieldLabel can point at it. */
  id?: string
  invalid?: boolean
  describedBy?: string
  /** Shown when nothing is picked. */
  emptyText?: string
  className?: string
}

/**
 * Picks several skills from the curated list without levels: chosen skills as removable tags, plus a
 * searchable, grouped list in a popover (cmdk, so it is fully keyboard driven).
 */
export function SkillMultiSelect({
  skills,
  value,
  onChange,
  max,
  addLabel = 'Add skill',
  label,
  id,
  invalid,
  describedBy,
  emptyText,
  className,
}: SkillMultiSelectProps) {
  const [open, setOpen] = useState(false)
  const byId = useMemo(() => new Map(skills.map((skill) => [skill.id, skill])), [skills])
  const groups = useMemo(() => {
    const map = new Map<SkillCategory, Skill[]>()
    for (const skill of skills) map.set(skill.category, [...(map.get(skill.category) ?? []), skill])
    return [...map.entries()]
  }, [skills])
  const chosen = new Set(value)
  const full = value.length >= max
  const buttonText = full ? `${max} picked` : addLabel

  const toggle = (skillId: string) => {
    if (chosen.has(skillId)) onChange(value.filter((idValue) => idValue !== skillId))
    else if (!full) onChange([...value, skillId])
  }

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      className={cn('flex flex-wrap items-center gap-1.5', className)}
    >
      {value.length === 0 && emptyText ? <span className="text-sm text-muted-foreground">{emptyText}</span> : null}
      {value.map((skillId) => {
        const skill = byId.get(skillId)
        if (!skill) return null
        return (
          <Badge key={skillId} variant="skill" className="h-7 gap-1 pr-1 pl-2.5 text-xs">
            {skill.name}
            <button
              type="button"
              onClick={() => toggle(skillId)}
              aria-label={`Remove ${skill.name}`}
              className="flex size-5 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </Badge>
        )
      })}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            size="sm"
            disabled={full}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            // Starts with the visible text and names the list, e.g. "Add skill: Skills for role 1".
            aria-label={`${buttonText}: ${label}`}
            className="h-7 border-dashed px-2.5 text-xs"
          >
            <Plus data-icon="inline-start" strokeWidth={1.75} />
            {buttonText}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(18rem,calc(100vw-2.5rem))] p-0">
          <Command
            label="Search skills"
            filter={(itemValue, search) => {
              const skill = byId.get(itemValue)
              const query = search.trim().toLowerCase()
              if (!skill) return 0
              return skill.name.toLowerCase().includes(query) || skill.slug.includes(query) ? 1 : 0
            }}
          >
            <CommandInput placeholder="Search skills" />
            <CommandList>
              <CommandEmpty>No skill by that name.</CommandEmpty>
              {groups.map(([category, items]) => (
                <CommandGroup key={category} heading={CATEGORY_LABELS[category]}>
                  {items.map((skill) => {
                    const selected = chosen.has(skill.id)
                    return (
                      <CommandItem
                        key={skill.id}
                        value={skill.id}
                        disabled={!selected && full}
                        onSelect={() => toggle(skill.id)}
                        aria-checked={selected}
                        role="option"
                      >
                        <span className="font-mono text-[0.8125rem]">{skill.name}</span>
                        <Check
                          className={cn('ml-auto size-4 text-primary', selected ? 'opacity-100' : 'opacity-0')}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              ))}
            </CommandList>
            <p className="border-t border-border px-3 py-2 font-mono text-xs text-muted-foreground" aria-live="polite">
              {value.length}/{max} picked
            </p>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
