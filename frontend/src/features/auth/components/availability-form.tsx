import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { FormAlert } from '@/components/common/form-alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { applyServerErrors } from '@/lib/forms'
import { browserTimeZone, timeZoneOptions } from '@/lib/timezones'
import { cn } from '@/lib/utils'
import { accountApi } from '../api'
import { availabilitySchema, type AvailabilityValues } from '../schemas'
import type { UserAccount } from '../types'

const QUICK_HOURS = [3, 5, 8, 12, 20]

interface AvailabilityFormProps {
  user: UserAccount
  submitLabel: string
  onSaved: (user: UserAccount) => void
  /** Large in onboarding (the page's one action), default inside settings. */
  submitSize?: 'default' | 'lg'
}

/**
 * Weekly hours and time zone: what teams compare before accepting someone (the "commitment" fields).
 * Used in onboarding and in settings.
 */
export function AvailabilityForm({ user, submitLabel, onSaved, submitSize = 'default' }: AvailabilityFormProps) {
  const options = timeZoneOptions() // computed once, cached in the module
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<AvailabilityValues>({
    resolver: zodResolver(availabilitySchema),
    defaultValues: {
      timezone: user.timezone ?? browserTimeZone(),
      hoursPerWeek: user.hoursPerWeek ?? 6,
    },
  })
  const { errors } = form.formState
  const hours = useWatch({ control: form.control, name: 'hoursPerWeek' })

  const save = useMutation({
    mutationFn: accountApi.saveAvailability,
    onSuccess: onSaved,
    onError: (error) => {
      const apiError = applyServerErrors(error, form.setError, ['timezone', 'hoursPerWeek'])
      if (apiError) setFormError(apiError.message)
    },
  })

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => {
        setFormError(null)
        save.mutate(values)
      })}
    >
      <FieldGroup>
        {formError ? <FormAlert>{formError}</FormAlert> : null}

        <Field data-invalid={!!errors.hoursPerWeek}>
          <FieldLabel htmlFor="hoursPerWeek">Hours per week</FieldLabel>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="hoursPerWeek"
              type="number"
              inputMode="numeric"
              min={1}
              max={40}
              className="w-24 font-mono"
              aria-invalid={!!errors.hoursPerWeek}
              aria-describedby="hours-hint"
              {...form.register('hoursPerWeek', { valueAsNumber: true })}
            />
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common choices">
              {QUICK_HOURS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={hours === value}
                  onClick={() => form.setValue('hoursPerWeek', value, { shouldValidate: true, shouldDirty: true })}
                  className={cn(
                    'h-8 rounded-md border px-2.5 font-mono text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none',
                    hours === value
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  {value} h
                </button>
              ))}
            </div>
          </div>
          {errors.hoursPerWeek ? (
            <FieldError id="hours-hint" errors={[errors.hoursPerWeek]} />
          ) : (
            <FieldDescription id="hours-hint">
              Be realistic: owners compare this with what their project needs.
            </FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!errors.timezone}>
          <FieldLabel htmlFor="timezone">Time zone</FieldLabel>
          <NativeSelect
            id="timezone"
            className="w-full"
            aria-invalid={!!errors.timezone}
            aria-describedby="timezone-hint"
            {...form.register('timezone')}
          >
            {options.map((option) => (
              <NativeSelectOption key={option.value} value={option.value}>
                {option.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {errors.timezone ? (
            <FieldError id="timezone-hint" errors={[errors.timezone]} />
          ) : (
            <FieldDescription id="timezone-hint">Teammates see this to plan calls and reviews.</FieldDescription>
          )}
        </Field>

        <Button
          type="submit"
          size={submitSize}
          className={submitSize === 'lg' ? 'w-full' : 'w-full sm:w-auto sm:self-start'}
          disabled={save.isPending}
        >
          {save.isPending ? 'Saving…' : submitLabel}
        </Button>
      </FieldGroup>
    </form>
  )
}
