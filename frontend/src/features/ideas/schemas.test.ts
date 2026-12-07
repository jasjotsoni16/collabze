import { describe, expect, it } from 'vitest'
import { formFieldFor, ideaSchema, newIdeaValues, toIdeaInput, type IdeaValues } from './schemas'

const valid = (): IdeaValues => ({
  ...newIdeaValues(['react'], 5),
  title: 'Study planner',
  summary: 'Turns a syllabus into weekly study sessions.',
  ownerRole: 'Frontend developer',
  roles: [{ id: null, title: 'Backend developer', description: '', slots: 1, filled: 0, skillIds: ['spring-boot'] }],
})

describe('idea form schema', () => {
  it('sends no time zone window when anyone may join', () => {
    const input = toIdeaInput(valid())
    expect(input).toMatchObject({ timezoneFrom: null, timezoneTo: null })
    expect(input).not.toHaveProperty('version')
  })

  it('sends the window and the version when editing', () => {
    const input = toIdeaInput({ ...valid(), anyTimezone: false, timezoneFrom: 3, timezoneTo: 7 }, 4)
    expect(input).toMatchObject({ timezoneFrom: 3, timezoneTo: 7, version: 4 })
  })

  it('suggests a window around the local offset', () => {
    expect(newIdeaValues([], 13)).toMatchObject({ timezoneFrom: 11, timezoneTo: 14 })
  })

  it('rejects fewer places than people already in a role, and a backwards window', () => {
    const result = ideaSchema.safeParse({
      ...valid(),
      roles: [{ ...valid().roles[0], slots: 1, filled: 2 }],
      anyTimezone: false,
      timezoneFrom: 8,
      timezoneTo: 2,
    })
    expect(result.success).toBe(false)
    const paths = result.error?.issues.map((issue) => issue.path.join('.'))
    expect(paths).toEqual(expect.arrayContaining(['roles.0.slots', 'timezoneTo']))
  })

  it('maps server field names onto form fields', () => {
    expect(formFieldFor('roles[2].skillIds')).toBe('roles.2.skillIds')
    expect(formFieldFor('timezoneWindow')).toBe('timezoneTo')
    expect(formFieldFor('ownerSkillIds')).toBe('ownerSkillIds')
    expect(formFieldFor('roles[0]')).toBeNull()
    expect(formFieldFor('version')).toBeNull()
  })
})
