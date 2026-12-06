import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { FormAlert } from '@/components/common/form-alert'
import { PasswordInput } from '@/components/common/password-input'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { authApi } from '@/features/auth/api'
import { AuthLayout } from '@/features/auth/components/auth-layout'
import { resetPasswordSchema, type ResetPasswordValues } from '@/features/auth/schemas'
import { session } from '@/features/auth/session'
import { applyServerErrors, tokenFromHash } from '@/lib/forms'

export default function ResetPasswordPage() {
  const location = useLocation()
  // Keyed on the fragment so a newly pasted link starts a fresh form.
  return <ResetPassword key={location.hash} />
}

function ResetPassword() {
  const location = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => tokenFromHash(location.hash))
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirm: '' },
    mode: 'onTouched',
  })
  const { errors } = form.formState

  useEffect(() => {
    // Keep the single-use token out of the address bar and browser history.
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname)
  }, [])

  const reset = useMutation({
    mutationFn: (values: ResetPasswordValues) => authApi.resetPassword(token ?? '', values.password),
    onSuccess: async () => {
      // The server signed this account out everywhere; if this tab was signed in, forget that session too.
      if (session.getState().status === 'authenticated') await session.signOut()
      toast.success('Password changed. Sign in with your new password.')
      navigate('/login', { replace: true })
    },
    onError: (error) => {
      const apiError = applyServerErrors(error, form.setError, ['password'])
      if (apiError) setFormError(apiError.message)
    },
  })

  const expired = !token || (reset.isError && toApiError(reset.error).code === 'token_invalid')

  return (
    <AuthLayout
      title="Choose a new password"
      description="You will be signed out on every device, then you can sign in with the new password."
      footer={
        <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
          Back to sign in
        </Link>
      }
    >
      {expired ? (
        <FormAlert title="This link is invalid or has expired">
          <p>
            Reset links work once, for 30 minutes.{' '}
            <Link to="/forgot-password" className="font-medium text-primary underline underline-offset-4">
              Request a new link
            </Link>
            .
          </p>
        </FormAlert>
      ) : (
        <form
          noValidate
          onSubmit={form.handleSubmit((values) => {
            setFormError(null)
            reset.mutate(values)
          })}
        >
          <FieldGroup>
            {formError ? <FormAlert>{formError}</FormAlert> : null}
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="password">New password</FieldLabel>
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
            <Button type="submit" size="lg" className="w-full" disabled={reset.isPending}>
              {reset.isPending ? 'Saving…' : 'Set new password'}
            </Button>
          </FieldGroup>
        </form>
      )}
    </AuthLayout>
  )
}
