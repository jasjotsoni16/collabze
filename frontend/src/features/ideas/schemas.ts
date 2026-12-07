import { z } from 'zod'
import { IDEA_LIMITS, IDEA_STAGES, type IdeaDetail, type IdeaInput } from './types'

export const TITLE_MAX = 100
export const SUMMARY_MAX = 300
export const DETAILS_MAX = 5000
export const ROLE_DESCRIPTION_MAX = 300

const wholeNumber = (min: number, max: number, unit: string) =>
  z
    .number({ error: `Enter a number of ${unit}.` })
    .int(`Use a whole number of ${unit}.`)
    .min(min, `At least ${min} ${min === 1 ? unit.replace(/s$/, '') : unit}.`)
    .max(max, `At most ${max} ${unit}.`)

const roleSchema = z.object({
  id: z.string().nullable(),
  title: z.string().trim().min(2, 'Name the role (at least 2 characters).').max(60, 'Use at most 60 characters.'),
  description: z.string().max(ROLE_DESCRIPTION_MAX, `Keep it under ${ROLE_DESCRIPTION_MAX} characters.`),
  slots: wholeNumber(1, 10, 'places'),
  /** People already on the team in this role (edit only); places cannot go below it. */
  filled: z.number(),
  skillIds: z
    .array(z.string())
    .min(1, 'Pick at least one skill for this role.')
    .max(IDEA_LIMITS.maxRoleSkills, `Pick at most ${IDEA_LIMITS.maxRoleSkills} skills.`),
})

/** Mirrors the backend's IdeaRequest. */
export const ideaSchema = z
  .object({
    title: z.string().trim().min(5, 'Use at least 5 characters.').max(TITLE_MAX, `Use at most ${TITLE_MAX} characters.`),
    summary: z
      .string()
      .trim()
      .min(20, 'Write at least 20 characters, so people know what it is.')
      .max(SUMMARY_MAX, `Use at most ${SUMMARY_MAX} characters.`),
    details: z.string().max(DETAILS_MAX, `Keep the details under ${DETAILS_MAX.toLocaleString('en')} characters.`),
    stage: z.enum(IDEA_STAGES, { error: 'Choose a stage.' }),
    ownerRole: z.string().trim().min(1, 'Say what you will do on the team.').max(60, 'Use at most 60 characters.'),
    ownerSkillIds: z
      .array(z.string())
      .min(1, 'Pick at least one skill you bring.')
      .max(IDEA_LIMITS.maxOwnerSkills, `Pick at most ${IDEA_LIMITS.maxOwnerSkills}.`),
    roles: z
      .array(roleSchema)
      .min(1, 'Add at least one role.')
      .max(IDEA_LIMITS.maxRoles, `Add at most ${IDEA_LIMITS.maxRoles} roles.`),
    stackSkillIds: z.array(z.string()).max(IDEA_LIMITS.maxStack, `Pick at most ${IDEA_LIMITS.maxStack}.`),
    hoursPerWeek: wholeNumber(1, 40, 'hours'),
    durationWeeks: wholeNumber(1, 52, 'weeks'),
    anyTimezone: z.boolean(),
    timezoneFrom: z.number(),
    timezoneTo: z.number(),
  })
  .superRefine((values, context) => {
    values.roles.forEach((role, index) => {
      if (role.slots < role.filled) {
        context.addIssue({
          code: 'custom',
          path: ['roles', index, 'slots'],
          message: `${role.filled} ${role.filled === 1 ? 'person is' : 'people are'} already in this role.`,
        })
      }
    })
    if (!values.anyTimezone && values.timezoneFrom > values.timezoneTo) {
      context.addIssue({ code: 'custom', path: ['timezoneTo'], message: 'Pick an end at or after the start.' })
    }
  })

export type IdeaValues = z.infer<typeof ideaSchema>
export type RoleValues = IdeaValues['roles'][number]

export const emptyRole = (): RoleValues => ({ id: null, title: '', description: '', slots: 1, filled: 0, skillIds: [] })

/** A new idea: one empty role, a modest commitment and no time zone preference. */
export function newIdeaValues(ownerSkillIds: string[] = [], localOffset = 0): IdeaValues {
  return {
    title: '',
    summary: '',
    details: '',
    stage: 'IDEA',
    ownerRole: '',
    ownerSkillIds,
    roles: [emptyRole()],
    stackSkillIds: [],
    hoursPerWeek: 6,
    durationWeeks: 8,
    anyTimezone: true,
    timezoneFrom: Math.max(-12, localOffset - 2),
    timezoneTo: Math.min(14, localOffset + 2),
  }
}

/** Form values for editing an existing idea. */
export function ideaToValues(idea: IdeaDetail, localOffset = 0): IdeaValues {
  const { timezoneFrom, timezoneTo } = idea.commitment
  const anyTimezone = timezoneFrom === null || timezoneTo === null
  return {
    title: idea.title,
    summary: idea.summary,
    details: idea.details ?? '',
    stage: idea.stage,
    ownerRole: idea.owner.role,
    ownerSkillIds: idea.owner.strengths.map((skill) => skill.id),
    roles: idea.roles.map((role) => ({
      id: role.id,
      title: role.title,
      description: role.description ?? '',
      slots: role.slots,
      filled: role.filled,
      skillIds: role.skills.map((skill) => skill.id),
    })),
    stackSkillIds: idea.stack.map((skill) => skill.id),
    hoursPerWeek: idea.commitment.hoursPerWeek,
    durationWeeks: idea.commitment.durationWeeks,
    anyTimezone,
    timezoneFrom: anyTimezone ? Math.max(-12, localOffset - 2) : timezoneFrom,
    timezoneTo: anyTimezone ? Math.min(14, localOffset + 2) : timezoneTo,
  }
}

/** Form values → API body. Call only after validation passed. */
export function toIdeaInput(values: IdeaValues, version?: number): IdeaInput {
  return {
    title: values.title.trim(),
    summary: values.summary.trim(),
    details: values.details.trim(),
    stage: values.stage,
    ownerRole: values.ownerRole.trim(),
    ownerSkillIds: values.ownerSkillIds,
    roles: values.roles.map((role) => ({
      id: role.id,
      title: role.title.trim(),
      description: role.description.trim(),
      slots: role.slots,
      skillIds: role.skillIds,
    })),
    stackSkillIds: values.stackSkillIds,
    hoursPerWeek: values.hoursPerWeek,
    durationWeeks: values.durationWeeks,
    timezoneFrom: values.anyTimezone ? null : values.timezoneFrom,
    timezoneTo: values.anyTimezone ? null : values.timezoneTo,
    ...(version === undefined ? {} : { version }),
  }
}

/**
 * Server field names → form field names: `roles[1].skillIds` → `roles.1.skillIds`,
 * `timezoneWindow` → `timezoneTo`. Returns null for fields the form does not show.
 */
export function formFieldFor(serverField: string): string | null {
  if (serverField === 'timezoneWindow' || serverField === 'timezoneFrom') return 'timezoneTo'
  const role = /^roles\[(\d+)]\.(title|description|slots|skillIds)$/.exec(serverField)
  if (role) return `roles.${role[1]}.${role[2]}`
  const known = ['title', 'summary', 'details', 'stage', 'ownerRole', 'ownerSkillIds', 'roles', 'stackSkillIds',
    'hoursPerWeek', 'durationWeeks', 'timezoneTo']
  return known.includes(serverField) ? serverField : null
}
