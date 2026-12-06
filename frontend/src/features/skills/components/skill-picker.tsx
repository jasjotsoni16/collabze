import { useId, useMemo, useState } from 'react'
import { Check, Plus, Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import {
  CATEGORY_LABELS,
  LEVEL_HINTS,
  LEVEL_LABELS,
  LEVELS,
  MAX_SKILLS,
  type Skill,
  type SkillCategory,
  type SkillChoice,
  type SkillLevel,
} from '../types'
import { SkillLevelMeter } from './skill-tag'

interface SkillPickerProps {
  /** The full curated list (from `useSkills`). */
  skills: Skill[]
  value: SkillChoice[]
  onChange: (next: SkillChoice[]) => void
  /** Level given to a newly added skill. */
  defaultLevel?: SkillLevel
  invalid?: boolean
  /** Id of an error or hint element describing the picker. */
  describedBy?: string
}

/**
 * Pick skills from the curated list and say how well you know each.
 * Chosen skills sit on top with a level control; below, a searchable list grouped by category.
 */
export function SkillPicker({
  skills,
  value,
  onChange,
  defaultLevel = 'INTERMEDIATE',
  invalid,
  describedBy,
}: SkillPickerProps) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<SkillCategory | 'ALL'>('ALL')

  const byId = useMemo(() => new Map(skills.map((skill) => [skill.id, skill])), [skills])
  const chosen = new Set(value.map((choice) => choice.skillId))
  const full = value.length >= MAX_SKILLS

  const categories = useMemo(() => [...new Set(skills.map((skill) => skill.category))], [skills])
  const normalisedQuery = query.trim().toLowerCase()
  const groups = categories
    .filter((c) => category === 'ALL' || c === category)
    .map((c) => ({
      category: c,
      skills: skills.filter(
        (skill) =>
          skill.category === c &&
          (normalisedQuery === '' ||
            skill.name.toLowerCase().includes(normalisedQuery) ||
            skill.slug.includes(normalisedQuery)),
      ),
    }))
    .filter((group) => group.skills.length > 0)

  const toggle = (skill: Skill) => {
    if (chosen.has(skill.id)) onChange(value.filter((choice) => choice.skillId !== skill.id))
    else if (!full) onChange([...value, { skillId: skill.id, level: defaultLevel }])
  }
  const setLevel = (skillId: string, level: SkillLevel) =>
    onChange(value.map((choice) => (choice.skillId === skillId ? { ...choice, level } : choice)))

  return (
    <div className="@container space-y-4" role="group" aria-label="Skills" aria-describedby={describedBy}>
      <div
        className={cn(
          'rounded-xl border bg-card shadow-xs',
          invalid ? 'border-destructive ring-3 ring-destructive/20' : 'border-border',
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
          <h3 id={`${id}-chosen`} className="text-sm font-medium">
            Your skills
          </h3>
          <span className="font-mono text-xs text-muted-foreground" aria-live="polite">
            {value.length}/{MAX_SKILLS}
          </span>
        </div>
        {value.length === 0 ? (
          <p className="px-4 py-5 text-sm text-muted-foreground">Nothing picked yet. Choose from the list below.</p>
        ) : (
          <ul aria-labelledby={`${id}-chosen`} className="divide-y divide-border">
            {value.map((choice) => {
              const skill = byId.get(choice.skillId)
              if (!skill) return null
              return (
                <li
                  key={choice.skillId}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-2.5 @md:grid-cols-[1fr_auto_auto]"
                >
                  <span className="col-start-1 row-start-1 min-w-0 truncate font-mono text-[0.8125rem]">{skill.name}</span>
                  <fieldset className="col-span-2 row-start-2 flex items-center @md:col-span-1 @md:col-start-2 @md:row-start-1">
                    <legend className="sr-only">How well do you know {skill.name}?</legend>
                    <div className="flex w-full rounded-md border border-border bg-background p-0.5 @md:w-auto">
                      {LEVELS.map((level) => (
                        <label
                          key={level}
                          title={LEVEL_HINTS[level]}
                          className={cn(
                            'flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[5px] px-2 text-xs transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring @md:flex-none',
                            choice.level === level
                              ? 'bg-card font-medium text-foreground shadow-xs ring-1 ring-border'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          <input
                            type="radio"
                            className="sr-only"
                            name={`${id}-level-${choice.skillId}`}
                            value={level}
                            checked={choice.level === level}
                            onChange={() => setLevel(choice.skillId, level)}
                          />
                          <SkillLevelMeter level={level} />
                          {LEVEL_LABELS[level]}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <button
                    type="button"
                    onClick={() => toggle(skill)}
                    aria-label={`Remove ${skill.name}`}
                    className="col-start-2 row-start-1 flex size-7 @md:col-start-3 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search skills"
            aria-label="Search skills"
            className="pl-9"
          />
        </div>

        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by category">
          {(['ALL', ...categories] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                'h-7 shrink-0 rounded-md border px-2.5 text-xs whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                category === c
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {c === 'ALL' ? 'All' : CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>

        <div className="max-h-80 space-y-4 overflow-y-auto rounded-xl border border-border bg-background/60 p-3 sm:p-4">
          {full ? (
            <p className="text-xs text-muted-foreground">
              You have picked {MAX_SKILLS}, the most a profile can list. Remove one to add another.
            </p>
          ) : null}
          {groups.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No skill matches “{query.trim()}”. The list is curated so teams can search it; try a broader name.
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.category} role="group" aria-labelledby={`${id}-${group.category}`}>
                <h4
                  id={`${id}-${group.category}`}
                  className="mb-2 font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase"
                >
                  {CATEGORY_LABELS[group.category]}
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {group.skills.map((skill) => {
                    const selected = chosen.has(skill.id)
                    return (
                      <button
                        key={skill.id}
                        type="button"
                        aria-pressed={selected}
                        disabled={!selected && full}
                        onClick={() => toggle(skill)}
                        className={cn(
                          'inline-flex h-7 items-center gap-1 rounded-md border px-2 font-mono text-[0.6875rem] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45',
                          selected
                            ? 'border-primary bg-primary-soft text-primary'
                            : 'border-border bg-card text-foreground/80 hover:border-foreground/25 hover:text-foreground',
                        )}
                      >
                        {selected ? (
                          <Check className="size-3" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Plus className="size-3 text-muted-foreground" strokeWidth={2} aria-hidden="true" />
                        )}
                        {skill.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
