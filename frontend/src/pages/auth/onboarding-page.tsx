import { Navigate, useNavigate } from 'react-router'
import { Logo } from '@/components/common/logo'
import { AvailabilityForm } from '@/features/auth/components/availability-form'
import { session } from '@/features/auth/session'
import { useCurrentUser } from '@/features/auth/use-session'

/** Last step of sign-up: availability and time zone, which every idea post and application is matched against. */
export default function OnboardingPage() {
  const user = useCurrentUser()
  const navigate = useNavigate()
  if (user.onboarded) return <Navigate to="/app" replace />

  const firstName = user.displayName.split(/\s+/)[0]
  return (
    <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
      <Logo className="self-start" />
      <main id="main" className="flex flex-1 items-center justify-center py-12">
        <div className="w-full max-w-md">
          <p className="font-mono text-xs text-muted-foreground">// last step</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Welcome, {firstName}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Teams on Collabze agree on time up front. Tell us how much you can give and where you are; you can change
            it later in settings.
          </p>
          <div className="mt-8 rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6">
            <AvailabilityForm
              user={user}
              submitLabel="Continue"
              submitSize="lg"
              onSaved={(updated) => {
                session.updateUser(updated)
                navigate('/app', { replace: true })
              }}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
