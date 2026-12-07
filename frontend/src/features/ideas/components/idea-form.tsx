import { useState, type ReactNode } from 'react'
import { Controller, useFieldArray, useForm, useWatch, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Lock, Plus, Trash2 } from 'lucide-react'
import { toApiError, type ApiError } from '@/api/problem'
import { FormAlert } from '@/components/common/form-alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { SkillMultiSelect } from '@/features/skills/components/skill-multi-select'
import type { Skill } from '@/features/skills/types'
import { cn } from '@/lib/utils'
import { UTC_OFFSETS, formatUtcOffset } from '../format'
import {
  DETAILS_MAX,
  ROLE_DESCRIPTION_MAX,
  SUMMARY_MAX,
  TITLE_MAX,
  emptyRole,
  formFieldFor,
  ideaSchema,
  type IdeaValues,
} from '../schemas'
import { IDEA_LIMITS, IDEA_STAGES, ideaStageHint, ideaStageLabel } from '../types'

function FormSection({ id, title, description, children }: {
  id: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="grid gap-5 border-t border-border py-8 md:grid-cols-[13rem_1fr] md:gap-10"
    >
      <div>
        <h2 id={`${id}-title`} className="text-base font-semibold tracking-tight">
          {title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="max-w-xl min-w-0">{children}</div>
    </section>
  )
}

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span className={cn('font-mono text-xs', value.length > max ? 'text-destructive' : 'text-muted-foreground')}>
      {value.length}/{max}
    </span>
  )
}

/** id/aria wiring shared by every input with an error message. */
function describe(name: string, invalid: boolean, hint?: string) {
  const ids = [invalid ? `${name}-error` : null, hint ?? null].filter(Boolean)
  return { id: name, 'aria-invalid': invalid, 'aria-describedby': ids.length ? ids.join(' ') : undefined }
}

interface IdeaFormProps {
  skills: Skill[]
  defaultValues: IdeaValues
  submitLabel: string
  /** Sends the values; a rejection is shown on the form (field errors next to fields, the rest as a banner). */
  onSubmit: (values: IdeaValues) => Promise<unknown>
  /** Turns a failure the form cannot place on a field into a banner; return null to use the server's message. */
  describeError?: (error: ApiError) => ReactNode | null
  onCancel: () => void
}

/** Create and edit an idea: the pitch, the owner, the roles needed, the stack and the commitment. */
export function IdeaForm({ skills, defaultValues, submitLabel, onSubmit, describeError, onCancel }: IdeaFormProps) {
  const [formError, setFormError] = useState<ReactNode>(null)
  const form = useForm<IdeaValues>({ resolver: zodResolver(ideaSchema), defaultValues, mode: 'onTouched' })
  const { control, register, formState } = form
  const { errors, isSubmitting } = formState
  const roles = useFieldArray({ control, name: 'roles', keyName: 'key' })
  const [title, summary, details, anyTimezone, roleValues] = useWatch({
    control,
    name: ['title', 'summary', 'details', 'anyTimezone', 'roles'],
  })

  const submit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      await onSubmit(values)
    } catch (error) {
      const apiError = toApiError(error)
      let placed = false
      for (const violation of apiError.fieldErrors) {
        const field = formFieldFor(violation.field)
        if (field) {
          form.setError(field as FieldPath<IdeaValues>, { type: 'server', message: violation.message }, { shouldFocus: !placed })
          placed = true
        }
      }
      if (!placed) setFormError(describeError?.(apiError) ?? apiError.message)
    }
  })

  return (
    <form noValidate onSubmit={submit} aria-label={submitLabel}>
      {formError ? <FormAlert className="mb-6">{formError}</FormAlert> : null}

      <FormSection id="pitch" title="The pitch" description="What you want to build. The title and pitch are public.">
        <FieldGroup>
          <Field data-invalid={!!errors.title}>
            <div className="flex items-baseline justify-between gap-3">
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Counter value={title} max={TITLE_MAX} />
            </div>
            <Input placeholder="Lecture Lens: searchable lecture transcripts" {...describe('title', !!errors.title)} {...register('title')} />
            <FieldError id="title-error" errors={[errors.title]} />
          </Field>

          <Field data-invalid={!!errors.summary}>
            <div className="flex items-baseline justify-between gap-3">
              <FieldLabel htmlFor="summary">Pitch</FieldLabel>
              <Counter value={summary} max={SUMMARY_MAX} />
            </div>
            <Textarea
              rows={3}
              placeholder="One or two sentences: who it is for and what it does."
              {...describe('summary', !!errors.summary, 'summary-hint')}
              {...register('summary')}
            />
            <FieldDescription id="summary-hint">Shown on Explore. Searchable.</FieldDescription>
            <FieldError id="summary-error" errors={[errors.summary]} />
          </Field>

          <fieldset className="space-y-2" aria-describedby={errors.stage ? 'stage-error' : undefined}>
            <legend className="mb-2 text-sm font-medium">Stage</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {IDEA_STAGES.map((stage) => (
                <label
                  key={stage}
                  className="flex cursor-pointer flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2.5 shadow-xs transition-colors hover:bg-accent has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-ring"
                >
                  <input type="radio" value={stage} className="sr-only" {...register('stage')} />
                  <span className="text-sm font-medium">{ideaStageLabel[stage]}</span>
                  <span className="text-xs text-muted-foreground">{ideaStageHint[stage]}</span>
                </label>
              ))}
            </div>
            <FieldError id="stage-error" errors={[errors.stage]} />
          </fieldset>

          <Field data-invalid={!!errors.details}>
            <div className="flex items-baseline justify-between gap-3">
              <FieldLabel htmlFor="details">Details for your team</FieldLabel>
              <Counter value={details} max={DETAILS_MAX} />
            </div>
            <Textarea
              rows={6}
              placeholder="Plans, links, the repo, open questions… (optional)"
              {...describe('details', !!errors.details, 'details-hint')}
              {...register('details')}
            />
            <FieldDescription id="details-hint" className="flex items-center gap-1.5">
              <Lock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Only you and your team can read this. It never appears in search.
            </FieldDescription>
            <FieldError id="details-error" errors={[errors.details]} />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection id="owner" title="You" description="What you will do yourself, so applicants see how the work splits.">
        <FieldGroup>
          <Field data-invalid={!!errors.ownerRole}>
            <FieldLabel htmlFor="ownerRole">Your role</FieldLabel>
            <Input placeholder="Frontend developer" {...describe('ownerRole', !!errors.ownerRole)} {...register('ownerRole')} />
            <FieldError id="ownerRole-error" errors={[errors.ownerRole]} />
          </Field>
          <Field data-invalid={!!errors.ownerSkillIds}>
            <FieldLabel htmlFor="ownerSkillIds">Skills you bring</FieldLabel>
            <Controller
              control={control}
              name="ownerSkillIds"
              render={({ field }) => (
                <SkillMultiSelect
                  id="ownerSkillIds"
                  label="Skills you bring"
                  skills={skills}
                  value={field.value}
                  onChange={field.onChange}
                  max={IDEA_LIMITS.maxOwnerSkills}
                  invalid={!!errors.ownerSkillIds}
                  describedBy={errors.ownerSkillIds ? 'ownerSkillIds-error' : 'ownerSkillIds-hint'}
                />
              )}
            />
            <FieldDescription id="ownerSkillIds-hint">Up to {IDEA_LIMITS.maxOwnerSkills}.</FieldDescription>
            <FieldError id="ownerSkillIds-error" errors={[errors.ownerSkillIds]} />
          </Field>
        </FieldGroup>
      </FormSection>

      <FormSection
        id="roles"
        title="Roles you need"
        description="Each role with the skills it needs and how many people. Applicants pick one role."
      >
        <ol className="space-y-3">
          {roles.fields.map((role, index) => {
            const roleErrors = errors.roles?.[index]
            const filled = roleValues[index]?.filled ?? 0
            const name = (field: string) => `roles.${index}.${field}`
            const minSlots = Math.max(1, filled)
            return (
              <li key={role.key} className="@container rounded-xl border border-border bg-card p-4 shadow-xs">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">
                    Role {index + 1}
                    {filled > 0 ? ` · ${filled} on the team` : ''}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={roles.fields.length === 1 || filled > 0}
                    title={filled > 0 ? 'People are in this role, so it cannot be removed' : undefined}
                    aria-label={`Remove role ${index + 1}`}
                    onClick={() => roles.remove(index)}
                  >
                    <Trash2 strokeWidth={1.75} />
                  </Button>
                </div>
                <div className="mt-2 grid gap-4 @md:grid-cols-[1fr_7rem]">
                  <Field data-invalid={!!roleErrors?.title}>
                    <FieldLabel htmlFor={name('title')}>Title</FieldLabel>
                    <Input
                      placeholder="Backend developer"
                      {...describe(name('title'), !!roleErrors?.title)}
                      {...register(`roles.${index}.title`)}
                    />
                    <FieldError id={`${name('title')}-error`} errors={[roleErrors?.title]} />
                  </Field>
                  <Field data-invalid={!!roleErrors?.slots}>
                    <FieldLabel htmlFor={name('slots')}>People</FieldLabel>
                    <NativeSelect
                      className="w-full"
                      {...describe(name('slots'), !!roleErrors?.slots)}
                      {...register(`roles.${index}.slots`, { setValueAs: Number })}
                    >
                      {Array.from({ length: 10 }, (_, slot) => slot + 1).map((slots) => (
                        <NativeSelectOption key={slots} value={slots} disabled={slots < minSlots}>
                          {slots}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                    <FieldError id={`${name('slots')}-error`} errors={[roleErrors?.slots]} />
                  </Field>
                </div>
                <Field className="mt-4" data-invalid={!!roleErrors?.skillIds}>
                  <FieldLabel htmlFor={name('skillIds')}>Skills needed</FieldLabel>
                  <Controller
                    control={control}
                    name={`roles.${index}.skillIds`}
                    render={({ field }) => (
                      <SkillMultiSelect
                        id={name('skillIds')}
                        label={`Skills for role ${index + 1}`}
                        skills={skills}
                        value={field.value}
                        onChange={field.onChange}
                        max={IDEA_LIMITS.maxRoleSkills}
                        invalid={!!roleErrors?.skillIds}
                        describedBy={roleErrors?.skillIds ? `${name('skillIds')}-error` : undefined}
                      />
                    )}
                  />
                  <FieldError id={`${name('skillIds')}-error`} errors={[roleErrors?.skillIds]} />
                </Field>
                <Field className="mt-4" data-invalid={!!roleErrors?.description}>
                  <FieldLabel htmlFor={name('description')}>
                    What they will do <span className="font-normal text-muted-foreground">(optional)</span>
                  </FieldLabel>
                  <Input
                    maxLength={ROLE_DESCRIPTION_MAX}
                    placeholder="Build the upload API and the transcription queue"
                    {...describe(name('description'), !!roleErrors?.description)}
                    {...register(`roles.${index}.description`)}
                  />
                  <FieldError id={`${name('description')}-error`} errors={[roleErrors?.description]} />
                </Field>
              </li>
            )
          })}
        </ol>
        <FieldError className="mt-3" id="roles-error" errors={[errors.roles?.root ?? errors.roles]} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          disabled={roles.fields.length >= IDEA_LIMITS.maxRoles}
          onClick={() => roles.append(emptyRole(), { focusName: `roles.${roles.fields.length}.title` })}
        >
          <Plus data-icon="inline-start" strokeWidth={1.75} />
          {roles.fields.length >= IDEA_LIMITS.maxRoles ? `${IDEA_LIMITS.maxRoles} roles at most` : 'Add a role'}
        </Button>
      </FormSection>

      <FormSection id="stack" title="Tech stack" description="What you plan to build it with. Optional, but it helps people find you.">
        <Field data-invalid={!!errors.stackSkillIds}>
          <FieldLabel htmlFor="stackSkillIds" className="sr-only">
            Tech stack
          </FieldLabel>
          <Controller
            control={control}
            name="stackSkillIds"
            render={({ field }) => (
              <SkillMultiSelect
                id="stackSkillIds"
                label="Tech stack"
                addLabel="Add technology"
                emptyText="Nothing picked yet."
                skills={skills}
                value={field.value}
                onChange={field.onChange}
                max={IDEA_LIMITS.maxStack}
                invalid={!!errors.stackSkillIds}
                describedBy={errors.stackSkillIds ? 'stackSkillIds-error' : undefined}
              />
            )}
          />
          <FieldError id="stackSkillIds-error" errors={[errors.stackSkillIds]} />
        </Field>
      </FormSection>

      <FormSection
        id="commitment"
        title="Commitment"
        description="What you expect from everyone who joins. Being clear here is the best defence against ghosting."
      >
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.hoursPerWeek}>
              <FieldLabel htmlFor="hoursPerWeek">Hours per week</FieldLabel>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={40}
                {...describe('hoursPerWeek', !!errors.hoursPerWeek)}
                {...register('hoursPerWeek', { valueAsNumber: true })}
              />
              <FieldError id="hoursPerWeek-error" errors={[errors.hoursPerWeek]} />
            </Field>
            <Field data-invalid={!!errors.durationWeeks}>
              <FieldLabel htmlFor="durationWeeks">Duration in weeks</FieldLabel>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={52}
                {...describe('durationWeeks', !!errors.durationWeeks)}
                {...register('durationWeeks', { valueAsNumber: true })}
              />
              <FieldError id="durationWeeks-error" errors={[errors.durationWeeks]} />
            </Field>
          </div>

          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium">Time zones</legend>
            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" className="size-4 accent-primary" {...register('anyTimezone')} />
              Anyone, from any time zone
            </label>
            {anyTimezone ? null : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="timezoneFrom">From</FieldLabel>
                  <NativeSelect className="w-full" id="timezoneFrom" {...register('timezoneFrom', { setValueAs: Number })}>
                    {UTC_OFFSETS.map((offset) => (
                      <NativeSelectOption key={offset} value={offset}>
                        {formatUtcOffset(offset)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
                <Field data-invalid={!!errors.timezoneTo}>
                  <FieldLabel htmlFor="timezoneTo">To</FieldLabel>
                  <NativeSelect className="w-full" {...describe('timezoneTo', !!errors.timezoneTo)} {...register('timezoneTo', { setValueAs: Number })}>
                    {UTC_OFFSETS.map((offset) => (
                      <NativeSelectOption key={offset} value={offset}>
                        {formatUtcOffset(offset)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <FieldError id="timezoneTo-error" errors={[errors.timezoneTo]} />
                </Field>
              </div>
            )}
          </fieldset>
        </FieldGroup>
      </FormSection>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-6">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  )
}
