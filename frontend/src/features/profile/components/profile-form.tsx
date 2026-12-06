import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormAlert } from '@/components/common/form-alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { applyServerErrors } from '@/lib/forms'
import { cn } from '@/lib/utils'
import { profileApi, profileKeys } from '../api'
import { BIO_MAX, profileSchema, toProfileInput, type ProfileValues } from '../schemas'
import type { Profile } from '../types'

interface ProfileFormProps {
  profile: Profile
  onSaved: (profile: Profile) => void
}

/** Name, bio and links. The picture and skills have their own controls. */
export function ProfileForm({ profile, onSaved }: ProfileFormProps) {
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: profile.displayName,
      bio: profile.bio ?? '',
      githubUrl: profile.githubUrl ?? '',
      portfolioUrl: profile.portfolioUrl ?? '',
    },
    mode: 'onTouched',
  })
  const { errors } = form.formState
  const bioLength = useWatch({ control: form.control, name: 'bio' }).length

  const save = useMutation({
    mutationFn: (values: ProfileValues) => profileApi.update(toProfileInput(values)),
    onSuccess: (saved) => {
      queryClient.setQueryData(profileKeys.mine(), saved)
      queryClient.setQueryData(profileKeys.byUsername(saved.username), saved)
      // Show the canonical links the server stored (e.g. "riya" became https://github.com/riya).
      form.reset({
        displayName: saved.displayName,
        bio: saved.bio ?? '',
        githubUrl: saved.githubUrl ?? '',
        portfolioUrl: saved.portfolioUrl ?? '',
      })
      onSaved(saved)
    },
    onError: (error) => {
      const apiError = applyServerErrors(error, form.setError, ['displayName', 'bio', 'githubUrl', 'portfolioUrl'])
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

        <Field data-invalid={!!errors.displayName}>
          <FieldLabel htmlFor="displayName">Name</FieldLabel>
          <Input
            id="displayName"
            autoComplete="name"
            aria-invalid={!!errors.displayName}
            aria-describedby={errors.displayName ? 'displayName-error' : undefined}
            {...form.register('displayName')}
          />
          <FieldError id="displayName-error" errors={[errors.displayName]} />
        </Field>

        <Field data-invalid={!!errors.bio}>
          <div className="flex items-baseline justify-between gap-3">
            <FieldLabel htmlFor="bio">Bio</FieldLabel>
            <span
              className={cn(
                'font-mono text-xs',
                bioLength > BIO_MAX ? 'text-destructive' : 'text-muted-foreground',
              )}
              aria-hidden="true"
            >
              {bioLength}/{BIO_MAX}
            </span>
          </div>
          <Textarea
            id="bio"
            rows={4}
            className="min-h-24"
            placeholder="What you like to build, what you are learning, and what kind of team you are looking for."
            aria-invalid={!!errors.bio}
            aria-describedby="bio-hint"
            {...form.register('bio')}
          />
          {errors.bio ? (
            <FieldError id="bio-hint" errors={[errors.bio]} />
          ) : (
            <FieldDescription id="bio-hint">Plain text, up to {BIO_MAX} characters.</FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!errors.githubUrl}>
          <FieldLabel htmlFor="githubUrl">GitHub</FieldLabel>
          <Input
            id="githubUrl"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="your-username"
            className="font-mono text-[0.8125rem]"
            aria-invalid={!!errors.githubUrl}
            aria-describedby="githubUrl-hint"
            {...form.register('githubUrl')}
          />
          {errors.githubUrl ? (
            <FieldError id="githubUrl-hint" errors={[errors.githubUrl]} />
          ) : (
            <FieldDescription id="githubUrl-hint">Your username or profile link.</FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!errors.portfolioUrl}>
          <FieldLabel htmlFor="portfolioUrl">Portfolio or website</FieldLabel>
          <Input
            id="portfolioUrl"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="https://your-site.dev"
            className="font-mono text-[0.8125rem]"
            aria-invalid={!!errors.portfolioUrl}
            aria-describedby={errors.portfolioUrl ? 'portfolioUrl-error' : undefined}
            {...form.register('portfolioUrl')}
          />
          <FieldError id="portfolioUrl-error" errors={[errors.portfolioUrl]} />
        </Field>

        <Button type="submit" className="w-full sm:w-auto sm:self-start" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save profile'}
        </Button>
      </FieldGroup>
    </form>
  )
}
