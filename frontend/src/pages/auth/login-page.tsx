import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toApiError, type ApiError } from '@/api/problem'
import { FormAlert } from '@/components/common/form-alert'
import { PasswordInput } from '@/components/common/password-input'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { authApi } from '@/features/auth/api'
import { AuthLayout } from '@/features/auth/components/auth-layout'
import { loginSchema, type LoginValues } from '@/features/auth/schemas'
import { session } from '@/features/auth/session'
import { safeNextPath } from '@/lib/forms'

export default function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = safeNextPath(searchParams.get('next'), '/app')
  const [formError, setFormError] = useState<ApiError | null>(null)
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  })
  const { errors } = form.formState

  const login = useMutation({
    mutationFn: (values: LoginValues) => authApi.login(values.email, values.password),
    onSuccess: (response) => {
      session.signIn(response)
      navigate(response.user.onboarded ? next : '/onboarding', { replace: true })
    },
    onError: (error) => setFormError(toApiError(error)),
  })

  const demo = useMutation({
    mutationFn: authApi.demo,
    onSuccess: (response) => {
      session.signIn(response)
      navigate('/app', { replace: true })
    },
    onError: (error) => setFormError(toApiError(error)),
  })

  const resend = useMutation({
    mutationFn: () => authApi.resendVerification(form.getValues('email')),
  })

  const notVerified = formError?.code === 'email_not_verified'

  return (
    <AuthLayout
      title="Sign in"
      description="Welcome back. Pick up where your team left off."
      footer={
        <>
          New to Collabze?{' '}
          <Link to="/signup" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
            Create an account
          </Link>
        </>
      }
    >
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => {
          setFormError(null)
          resend.reset()
          login.mutate(values)
        })}
      >
        <FieldGroup>
          {notVerified ? (
            <FormAlert variant="info" title="Confirm your email first">
              {resend.isSuccess ? (
                <p>We sent a new link to {form.getValues('email')}. It works for 24 hours.</p>
              ) : (
                <p>
                  Open the link we emailed you, or{' '}
                  <button
                    type="button"
                    onClick={() => resend.mutate()}
                    disabled={resend.isPending}
                    className="font-medium text-primary underline underline-offset-4 disabled:opacity-60"
                  >
                    {resend.isPending ? 'sending…' : 'send a new link'}
                  </button>
                  .
                </p>
              )}
            </FormAlert>
          ) : formError ? (
            <FormAlert>{formError.message}</FormAlert>
          ) : null}

          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...form.register('email')}
            />
            <FieldError id="email-error" errors={[errors.email]} />
          </Field>

          <Field data-invalid={!!errors.password}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Link
                to="/forgot-password"
                className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...form.register('password')}
            />
            <FieldError id="password-error" errors={[errors.password]} />
          </Field>

          <Button type="submit" size="lg" className="w-full" disabled={login.isPending || demo.isPending}>
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </Button>
        </FieldGroup>
      </form>
      <div className="mt-6 border-t border-border pt-6 text-center">
        <p className="text-sm text-muted-foreground">Just looking? Use a shared account with a team, a board and chat.</p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 w-full"
          disabled={login.isPending || demo.isPending}
          onClick={() => {
            setFormError(null)
            demo.mutate()
          }}
        >
          {demo.isPending ? 'Opening the demo…' : 'Try the demo account'}
        </Button>
      </div>
    </AuthLayout>
  )
}
