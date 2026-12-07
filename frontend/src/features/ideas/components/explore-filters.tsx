import { useEffect, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { SkillMultiSelect } from '@/features/skills/components/skill-multi-select'
import type { Skill } from '@/features/skills/types'
import { HOUR_CAPS, hasActiveFilters } from '../filters'
import { IDEA_STAGES, ideaStageLabel, type IdeaFilters, type IdeaStage } from '../types'

const SEARCH_DELAY_MS = 350
const MAX_SKILL_FILTERS = 10

interface ExploreFiltersProps {
  filters: IdeaFilters
  /** The curated list; the skill filter is hidden until it has loaded. */
  skills: Skill[] | undefined
  onChange: (next: IdeaFilters) => void
}

/** Search box, skills, stage and weekly hours. Every change resets to the first page. */
export function ExploreFilters({ filters, skills, onChange }: ExploreFiltersProps) {
  const [text, setText] = useState(filters.q)
  const [urlQuery, setUrlQuery] = useState(filters.q)

  // The URL's query changed (typing settled, back button, "Clear filters"): show it unless it is what was typed.
  if (filters.q !== urlQuery) {
    setUrlQuery(filters.q)
    if (text.trim() !== filters.q) setText(filters.q)
  }

  // Search as you type, once typing pauses.
  useEffect(() => {
    if (text.trim() === filters.q) return
    const timer = setTimeout(() => onChange({ ...filters, q: text.trim(), page: 0 }), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, filters, onChange])

  const bySlug = useMemo(() => new Map((skills ?? []).map((skill) => [skill.slug, skill])), [skills])
  const byId = useMemo(() => new Map((skills ?? []).map((skill) => [skill.id, skill])), [skills])
  const selectedIds = filters.skills.flatMap((slug) => bySlug.get(slug)?.id ?? [])

  return (
    <div className="space-y-3">
      <form
        role="search"
        className="flex flex-col gap-3 md:flex-row md:items-center"
        onSubmit={(event) => {
          event.preventDefault()
          onChange({ ...filters, q: text.trim(), page: 0 })
        }}
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Search ideas and roles"
            aria-label="Search ideas and roles"
            maxLength={200}
            className="pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 md:flex">
          <NativeSelect
            aria-label="Stage"
            className="w-full md:w-36"
            value={filters.stage ?? ''}
            onChange={(event) =>
              onChange({ ...filters, stage: (event.target.value || null) as IdeaStage | null, page: 0 })
            }
          >
            <NativeSelectOption value="">Any stage</NativeSelectOption>
            {IDEA_STAGES.map((stage) => (
              <NativeSelectOption key={stage} value={stage}>
                {ideaStageLabel[stage]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Hours per week"
            className="w-full md:w-40"
            value={filters.maxHours ?? ''}
            onChange={(event) =>
              onChange({ ...filters, maxHours: event.target.value ? Number(event.target.value) : null, page: 0 })
            }
          >
            <NativeSelectOption value="">Any hours</NativeSelectOption>
            {HOUR_CAPS.map((hours) => (
              <NativeSelectOption key={hours} value={hours}>
                Up to {hours} h/week
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {skills ? (
          <SkillMultiSelect
            label="Skills"
            addLabel={selectedIds.length ? 'Add skill' : 'Filter by skill'}
            skills={skills}
            value={selectedIds}
            max={MAX_SKILL_FILTERS}
            onChange={(ids) =>
              onChange({ ...filters, skills: ids.flatMap((id) => byId.get(id)?.slug ?? []), page: 0 })
            }
          />
        ) : (
          <span />
        )}
        {hasActiveFilters(filters) ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setText('')
              onChange({ q: '', skills: [], stage: null, maxHours: null, page: 0 })
            }}
          >
            <X data-icon="inline-start" strokeWidth={1.75} />
            Clear filters
          </Button>
        ) : null}
      </div>
    </div>
  )
}
