import { useState, type FocusEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { FormAlert } from '@/components/common/form-alert'
import { PasswordInput } from '@/components/common/password-input'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { authApi } from '@/features/auth/api'
import { AuthLayout } from '@/features/auth/components/auth-layout'
import { signupSchema, USERNAME_PATTERN, type SignupValues } from '@/features/auth/schemas'
import { applyServerErrors } from '@/lib/forms'
import type { ApiError } from '@/api/problem'

type Availability = 'idle' | 'checking' | 'available' | 'taken'

export default function SignupPage() {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<ApiError | null>(null)
  const [availability, setAvailability] = useState<Availability>('idle')
  const form = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { displayName: '', username: '', email: '', password: '' },
    mode: 'onTouched',
  })
  const { errors } = form.formState

  const register = useMutation({
    mutationFn: authApi.register,
    onSuccess: (_, values) => navigate('/verify-email', { state: { email: values.email } }),
    onError: (error) =>
      setFormError(applyServerErrors(error, form.setError, ['displayName', 'username', 'email', 'password'])),
  })

  /** Checks the name as soon as the user leaves the field, so they do not find out only on submit. */
  async function checkUsername(username: string) {
    if (!USERNAME_PATTERN.test(username.trim())) {
      setAvailability('idle')
      return
    }
    setAvailability('checking')
    try {
      const available = await authApi.usernameAvailable(username.trim())
      setAvailability(available ? 'available' : 'taken')
      if (!available) form.setError('username', { type: 'server', message: 'This username is already taken.' })
    } catch {
      setAvailability('idle') // the submit will report it anyway
    }
  }

  const usernameField = form.register('username', {
    onChange: () => setAvailability('idle'),
    onBlur: (event: FocusEvent<HTMLInputElement>) => void checkUsername(event.target.value),
  })

  return (
    <AuthLayout
      title="Create your account"
      description="Post ideas, apply to teams and build with people who have the skills you are missing."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
            Sign in
          </Link>
        </>
      }
    >
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => {
          setFormError(null)
          register.mutate(values)
        })}
      >
        <FieldGroup>
          {formError ? <FormAlert>{formError.message}</FormAlert> : null}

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

          <Field data-invalid={!!errors.username}>
            <FieldLabel htmlFor="username">Username</FieldLabel>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-muted-foreground">
                @
              </span>
              <Input
                id="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className="pl-7 font-mono"
                aria-invalid={!!errors.username}
                aria-describedby="username-hint"
                {...usernameField}
              />
            </div>
            {errors.username ? (
              <FieldError id="username-hint" errors={[errors.username]} />
            ) : (
              <FieldDescription id="username-hint" aria-live="polite">
                {availability === 'checking'
                  ? 'Checking…'
                  : availability === 'available'
                    ? <span className="text-success">Available</span>
                    : 'Your public handle, e.g. on your profile and in teams.'}
              </FieldDescription>
            )}
          </Field>

          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...form.register('email')}
            />
            <FieldError id="email-error" errors={[errors.email]} />
          </Field>

          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              aria-describedby="password-hint"
              {...form.register('password')}
            />
            {errors.password ? (
              <FieldError id="password-hint" errors={[errors.password]} />
            ) : (
              <FieldDescription id="password-hint">At least 8 characters.</FieldDescription>
            )}
          </Field>

          <Button type="submit" size="lg" className="w-full" disabled={register.isPending}>
            {register.isPending ? 'Creating account…' : 'Create account'}
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
