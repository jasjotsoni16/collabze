import { useEffect, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { FormAlert } from '@/components/common/form-alert'
import { PasswordInput } from '@/components/common/password-input'
import { ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { authApi } from '@/features/auth/api'
import { AvailabilityForm } from '@/features/auth/components/availability-form'
import { changePasswordSchema, type ChangePasswordValues } from '@/features/auth/schemas'
import { session } from '@/features/auth/session'
import { useCurrentUser } from '@/features/auth/use-session'
import { profileKeys, useMyProfile } from '@/features/profile/api'
import { AvatarUpload } from '@/features/profile/components/avatar-upload'
import { ProfileForm } from '@/features/profile/components/profile-form'
import { SkillsForm } from '@/features/profile/components/skills-form'
import { useMyBlocks } from '@/features/safety/api'
import { useSkills } from '@/features/skills/api'
import { BlockedList } from '@/features/safety/components/blocked-list'
import { applyServerErrors } from '@/lib/forms'
import { cn } from '@/lib/utils'

function SettingsSection({ id, title, description, children, wide = false }: {
  id: string
  title: string
  description: string
  children: ReactNode
  /** For controls that need room (the skill picker). */
  wide?: boolean
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-24 gap-5 border-t border-border py-8 md:grid-cols-[14rem_1fr] md:gap-10"
    >
      <div>
        <h2 id={`${id}-title`} className="text-base font-semibold tracking-tight">
          {title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className={cn('min-w-0', wide ? 'max-w-xl' : 'max-w-md')}>{children}</div>
    </section>
  )
}

function FormSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-9 w-full" />
    </div>
  )
}

/** Picture, name, bio, links and skills: everything on the public profile. */
function ProfileSections() {
  const user = useCurrentUser()
  const profile = useMyProfile()

  const body = (render: (data: NonNullable<typeof profile.data>) => ReactNode) => {
    if (profile.isPending) return <FormSkeleton />
    if (profile.isError) {
      return <ErrorState message={toApiError(profile.error).message} onRetry={() => void profile.refetch()} />
    }
    return render(profile.data)
  }

  return (
    <>
      <SettingsSection id="profile" title="Profile" description="What members see on your public profile.">
        <div className="space-y-8">
          <AvatarUpload user={user} />
          {body((data) => (
            <ProfileForm
              key={data.id}
              profile={data}
              onSaved={(saved) => {
                session.updateUser({ ...user, displayName: saved.displayName })
                toast.success('Profile saved.')
              }}
            />
          ))}
        </div>
      </SettingsSection>

      <SettingsSection
        id="skills"
        wide
        title="Skills"
        description="Idea owners search by skill. Be honest about levels: teams plan around them."
      >
        {body((data) => (
          <SkillsForm
            key={data.id}
            initial={data.skills.map((skill) => ({ skillId: skill.id, level: skill.level }))}
            submitLabel="Save skills"
            onSaved={() => toast.success('Skills saved.')}
          />
        ))}
      </SettingsSection>
    </>
  )
}

function AccountDetails() {
  const user = useCurrentUser()
  const rows = [
    { label: 'Name', value: user.displayName },
    { label: 'Username', value: `@${user.username}`, mono: true },
    { label: 'Email', value: user.email },
  ]
  return (
    <dl className="divide-y divide-border rounded-xl border border-border bg-card text-sm shadow-xs">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-3">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className={row.mono ? 'truncate font-mono text-xs' : 'truncate'}>{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function ChangePasswordForm() {
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
    mode: 'onTouched',
  })
  const { errors } = form.formState

  const change = useMutation({
    mutationFn: (values: ChangePasswordValues) => authApi.changePassword(values.currentPassword, values.newPassword),
    onSuccess: (response) => {
      session.signIn(response)
      form.reset()
      toast.success('Password changed. Your other devices were signed out.')
    },
    onError: (error) => {
      const apiError = applyServerErrors(error, form.setError, ['currentPassword', 'newPassword'])
      if (apiError) setFormError(apiError.message)
    },
  })

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => {
        setFormError(null)
        change.mutate(values)
      })}
    >
      <FieldGroup>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Field data-invalid={!!errors.currentPassword}>
          <FieldLabel htmlFor="currentPassword">Current password</FieldLabel>
          <PasswordInput
            id="currentPassword"
            autoComplete="current-password"
            aria-invalid={!!errors.currentPassword}
            aria-describedby={errors.currentPassword ? 'currentPassword-error' : undefined}
            {...form.register('currentPassword')}
          />
          <FieldError id="currentPassword-error" errors={[errors.currentPassword]} />
        </Field>
        <Field data-invalid={!!errors.newPassword}>
          <FieldLabel htmlFor="newPassword">New password</FieldLabel>
          <PasswordInput
            id="newPassword"
            autoComplete="new-password"
            aria-invalid={!!errors.newPassword}
            aria-describedby="newPassword-hint"
            {...form.register('newPassword')}
          />
          {errors.newPassword ? (
            <FieldError id="newPassword-hint" errors={[errors.newPassword]} />
          ) : (
            <FieldDescription id="newPassword-hint">At least 8 characters.</FieldDescription>
          )}
        </Field>
        <Field data-invalid={!!errors.confirm}>
          <FieldLabel htmlFor="confirm">Repeat new password</FieldLabel>
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            aria-describedby={errors.confirm ? 'confirm-error' : undefined}
            {...form.register('confirm')}
          />
          <FieldError id="confirm-error" errors={[errors.confirm]} />
        </Field>
        <Button type="submit" className="w-full sm:w-auto sm:self-start" disabled={change.isPending}>
          {change.isPending ? 'Saving…' : 'Change password'}
        </Button>
      </FieldGroup>
    </form>
  )
}

export default function SettingsPage() {
  const user = useCurrentUser()
  const queryClient = useQueryClient()
  const { hash } = useLocation()
  const profileLoaded = useMyProfile().isSuccess
  const blocksLoaded = useMyBlocks().isSuccess
  const skillsLoaded = useSkills().isSuccess

  // Jump to #section links (from the dashboard and profile); again once the sections above have loaded.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash, profileLoaded, blocksLoaded, skillsLoaded])

  return (
    <div>
      <p className="font-mono text-xs text-muted-foreground">// settings</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Settings</h1>

      <div className="mt-8">
        <ProfileSections />

        <SettingsSection
          id="availability"
          title="Availability"
          description="Shown to idea owners when you apply, and to your teammates."
        >
          <AvailabilityForm
            user={user}
            submitLabel="Save availability"
            onSaved={(updated) => {
              session.updateUser(updated)
              void queryClient.invalidateQueries({ queryKey: profileKeys.all })
              toast.success('Availability saved.')
            }}
          />
        </SettingsSection>

        <SettingsSection id="account" title="Account" description="How you sign in. Your email is never shown to others.">
          <AccountDetails />
        </SettingsSection>

        <SettingsSection
          id="password"
          title="Password"
          description="Changing it signs you out everywhere except this device."
        >
          {user.demo ? (
            <p className="text-sm text-muted-foreground">The demo account is shared, so its password can&apos;t be changed.</p>
          ) : (
            <ChangePasswordForm />
          )}
        </SettingsSection>

        <SettingsSection
          id="blocked"
          title="Blocked people"
          description="They can't apply to your ideas and you can't apply to theirs. They are not told."
        >
          <BlockedList />
        </SettingsSection>
      </div>
    </div>
  )
}
