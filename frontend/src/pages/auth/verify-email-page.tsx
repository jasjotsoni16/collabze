import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { MailCheck } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { toApiError } from '@/api/problem'
import { FormAlert } from '@/components/common/form-alert'
import { PageLoader } from '@/components/common/page-loader'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { authApi } from '@/features/auth/api'
import { AuthLayout } from '@/features/auth/components/auth-layout'
import { emailSchema, type EmailValues } from '@/features/auth/schemas'
import { session } from '@/features/auth/session'
import { useSession } from '@/features/auth/use-session'
import { tokenFromHash } from '@/lib/forms'

const RESEND_COOLDOWN_SECONDS = 30

/**
 * Two modes:
 * - Opened from the email (#token=...): confirms the address, signs in and continues to onboarding.
 * - Right after sign-up, or when a link expired: "check your inbox" with a resend form.
 */
export default function VerifyEmailPage() {
  const location = useLocation()
  // Keyed on the fragment: pasting a new link into an open tab only changes the hash, which must start over.
  return <VerifyEmail key={location.hash} />
}

function VerifyEmail() {
  const location = useLocation()
  // Read once: the fragment is removed from the address bar straight away so the token is not left in history.
  const [token] = useState(() => tokenFromHash(location.hash))
  return token ? <ConfirmWithToken token={token} /> : <CheckInbox initialEmail={emailFromState(location.state)} />
}

function emailFromState(state: unknown): string {
  return typeof state === 'object' && state !== null && 'email' in state && typeof state.email === 'string'
    ? state.email
    : ''
}

function ConfirmWithToken({ token }: { token: string }) {
  const navigate = useNavigate()
  const started = useRef(false)
  // Wait for the startup refresh to settle first. Otherwise, in a browser already signed in to another account,
  // that refresh could finish after this sign-in and put the old account (and its cookie) back.
  const sessionSettled = useSession().status !== 'loading'
  const verify = useMutation({
    mutationFn: authApi.verifyEmail,
    onSuccess: (response) => {
      session.signIn(response)
      navigate(response.user.onboarded ? '/app' : '/onboarding', { replace: true })
    },
  })

  useEffect(() => {
    // Links are single-use: StrictMode runs effects twice in development, so guard against a second request.
    if (started.current || !sessionSettled) return
    started.current = true
    window.history.replaceState(window.history.state, '', window.location.pathname)
    verify.mutate(token)
  }, [token, verify, sessionSettled])

  if (verify.isError) {
    const error = toApiError(verify.error)
    return (
      <CheckInbox
        initialEmail=""
        notice={
          <FormAlert title={error.code === 'token_invalid' ? 'This link has expired' : 'Could not confirm your email'}>
            {error.message}
          </FormAlert>
        }
      />
    )
  }
  return <PageLoader />
}

function CheckInbox({ initialEmail, notice }: { initialEmail: string; notice?: ReactNode }) {
  const [cooldown, setCooldown] = useState(0)
  const form = useForm<EmailValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: initialEmail },
  })
  const { errors } = form.formState

  const resend = useMutation({
    mutationFn: (values: EmailValues) => authApi.resendVerification(values.email),
    onSuccess: () => setCooldown(RESEND_COOLDOWN_SECONDS),
  })

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  return (
    <AuthLayout
      title="Check your inbox"
      description={
        initialEmail ? (
          'We emailed you a confirmation link. Open it on this device to finish setting up your account.'
        ) : (
          'Enter your email and we will send you a new confirmation link.'
        )
      }
      footer={
        <>
          Already confirmed?{' '}
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.handleSubmit((values) => resend.mutate(values))}>
        <FieldGroup>
          {notice}
          {initialEmail && !notice ? (
            <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 text-sm shadow-xs">
              <MailCheck className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <p>
                  Sent to <span className="font-medium break-all">{initialEmail}</span>
                </p>
                <p className="text-muted-foreground">
                  The link works for 24 hours. Nothing there? Check spam, or send another one below.
                </p>
              </div>
            </div>
          ) : null}
          {resend.isSuccess ? (
            <FormAlert variant="success">If that address has an unconfirmed account, a new link is on its way.</FormAlert>
          ) : null}
          {resend.isError ? <FormAlert>{toApiError(resend.error).message}</FormAlert> : null}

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

          <Button type="submit" variant="outline" size="lg" className="w-full" disabled={resend.isPending || cooldown > 0}>
            {resend.isPending ? 'Sending…' : cooldown > 0 ? `Send again in ${cooldown}s` : 'Send a new link'}
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
