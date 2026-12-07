import { IDEA_STAGES, type IdeaFilters, type IdeaStage } from './types'

/*
 * Explore filters live in the URL (?q=&skill=react&skill=figma&stage=IDEA&maxHours=8&page=2), so a search
 * can be shared, bookmarked and restored with the back button. Page numbers in the URL are one-based.
 */

export const EMPTY_FILTERS: IdeaFilters = { q: '', skills: [], stage: null, maxHours: null, page: 0 }

/** Hour caps offered in the filter; the server accepts any 1–40. */
export const HOUR_CAPS = [4, 8, 12, 20] as const

const MAX_QUERY = 200

function positiveInt(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null
  const number = Number(value)
  return number > 0 ? number : null
}

/** Reads filters from the URL, dropping anything the API would reject. */
export function parseFilters(params: URLSearchParams): IdeaFilters {
  const stage = params.get('stage')
  const maxHours = positiveInt(params.get('maxHours'))
  const page = positiveInt(params.get('page'))
  return {
    q: (params.get('q') ?? '').slice(0, MAX_QUERY),
    skills: [...new Set(params.getAll('skill').filter((slug) => /^[a-z0-9-]{1,40}$/.test(slug)))].slice(0, 10),
    stage: IDEA_STAGES.includes(stage as IdeaStage) ? (stage as IdeaStage) : null,
    maxHours: maxHours !== null && maxHours <= 40 ? maxHours : null,
    page: page !== null && page <= 500 ? page - 1 : 0,
  }
}

/** The URL query for some filters; defaults are left out to keep links short. */
export function filtersToParams(filters: IdeaFilters): URLSearchParams {
  const params = new URLSearchParams()
  const q = filters.q.trim()
  if (q) params.set('q', q)
  filters.skills.forEach((slug) => params.append('skill', slug))
  if (filters.stage) params.set('stage', filters.stage)
  if (filters.maxHours) params.set('maxHours', String(filters.maxHours))
  if (filters.page > 0) params.set('page', String(filters.page + 1))
  return params
}

export function hasActiveFilters(filters: IdeaFilters): boolean {
  return filters.q.trim() !== '' || filters.skills.length > 0 || filters.stage !== null || filters.maxHours !== null
}
