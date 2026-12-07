import { describe, expect, it } from 'vitest'
import { EMPTY_FILTERS, filtersToParams, hasActiveFilters, parseFilters } from './filters'

describe('explore filters in the URL', () => {
  it('round-trips every filter with a one-based page in the URL', () => {
    const filters = { q: 'study planner', skills: ['react', 'figma'], stage: 'PROTOTYPE' as const, maxHours: 8, page: 2 }
    const params = filtersToParams(filters)

    expect(params.toString()).toBe('q=study+planner&skill=react&skill=figma&stage=PROTOTYPE&maxHours=8&page=3')
    expect(parseFilters(params)).toEqual(filters)
  })

  it('leaves defaults out of the URL', () => {
    expect(filtersToParams(EMPTY_FILTERS).toString()).toBe('')
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false)
    expect(hasActiveFilters({ ...EMPTY_FILTERS, page: 3 })).toBe(false)
  })

  it('drops values the API would reject instead of failing the search', () => {
    const parsed = parseFilters(
      new URLSearchParams('stage=LAUNCHED&maxHours=99&page=-1&skill=React!&skill=go&skill=go'),
    )
    expect(parsed).toEqual({ ...EMPTY_FILTERS, skills: ['go'] })
  })
})
