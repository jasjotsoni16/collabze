import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toApiError } from '@/api/problem'
import { FormAlert } from '@/components/common/form-alert'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { authApi } from '@/features/auth/api'
import { AuthLayout } from '@/features/auth/components/auth-layout'
import { emailSchema, type EmailValues } from '@/features/auth/schemas'

export default function ForgotPasswordPage() {
  const form = useForm<EmailValues>({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } })
  const { errors } = form.formState
  const request = useMutation({ mutationFn: (values: EmailValues) => authApi.forgotPassword(values.email) })

  return (
    <AuthLayout
      title="Reset your password"
      description="Enter the email you signed up with. We will send you a link to choose a new password."
      footer={
        <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
          Back to sign in
        </Link>
      }
    >
      {request.isSuccess ? (
        <FormAlert variant="success" title="Check your inbox">
          If an account exists for {request.variables.email}, a reset link is on its way. It works for 30 minutes.
        </FormAlert>
      ) : (
        <form noValidate onSubmit={form.handleSubmit((values) => request.mutate(values))}>
          <FieldGroup>
            {request.isError ? <FormAlert>{toApiError(request.error).message}</FormAlert> : null}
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
            <Button type="submit" size="lg" className="w-full" disabled={request.isPending}>
              {request.isPending ? 'Sending…' : 'Send reset link'}
            </Button>
          </FieldGroup>
        </form>
      )}
    </AuthLayout>
  )
}
