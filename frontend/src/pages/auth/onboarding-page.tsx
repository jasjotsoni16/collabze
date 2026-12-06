import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { toApiError } from '@/api/problem'
import { Logo } from '@/components/common/logo'
import { ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AvailabilityForm } from '@/features/auth/components/availability-form'
import { session } from '@/features/auth/session'
import { useCurrentUser } from '@/features/auth/use-session'
import { useMyProfile } from '@/features/profile/api'
import { SkillsForm } from '@/features/profile/components/skills-form'
import { cn } from '@/lib/utils'

const STEPS = ['Skills', 'Availability'] as const

function StepIndicator({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-2 font-mono text-xs" aria-label="Onboarding progress">
      {STEPS.map((label, index) => (
        <li key={label} className="flex items-center gap-2" aria-current={index === step ? 'step' : undefined}>
          {index > 0 ? <span className="h-px w-6 bg-border" aria-hidden="true" /> : null}
          <span
            className={cn(
              'flex size-5 items-center justify-center rounded-full border text-[0.625rem]',
              index <= step ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground',
            )}
            aria-hidden="true"
          >
            {index + 1}
          </span>
          <span className={index === step ? 'text-foreground' : 'text-muted-foreground'}>
            {label}
            <span className="sr-only">{index < step ? ' (done)' : ''}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

/**
 * After sign-up: skills first (what you bring), then weekly hours and time zone (what you can give).
 * Both are what idea posts and applications are matched against.
 */
export default function OnboardingPage() {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const profile = useMyProfile()
  const [step, setStep] = useState(0)
  if (user.onboarded) return <Navigate to="/app" replace />

  const firstName = user.displayName.split(/\s+/)[0]

  let body
  if (step === 0) {
    if (profile.isPending) {
      body = <Skeleton className="h-96 w-full rounded-xl" aria-label="Loading" />
    } else if (profile.isError) {
      body = <ErrorState message={toApiError(profile.error).message} onRetry={() => void profile.refetch()} />
    } else {
      body = (
        <SkillsForm
          initial={profile.data.skills.map((skill) => ({ skillId: skill.id, level: skill.level }))}
          submitLabel="Continue"
          submitSize="lg"
          requireOne
          onSaved={() => setStep(1)}
        />
      )
    }
  } else {
    body = (
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6">
        <AvailabilityForm
          user={user}
          submitLabel="Finish"
          submitSize="lg"
          onSaved={(updated) => {
            session.updateUser(updated)
            navigate('/app', { replace: true })
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
      <Logo className="self-start" />
      <main id="main" className="flex flex-1 justify-center py-10 sm:py-14">
        <div className={cn('w-full', step === 0 ? 'max-w-xl' : 'max-w-md')}>
          <StepIndicator step={step} />
          {step === 0 ? (
            <>
              <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight">Welcome, {firstName}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                What can you bring to a team? Pick the skills you would use on a project and how well you know each.
                Idea owners search by these.
              </p>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" className="mt-4 -ml-2.5" onClick={() => setStep(0)}>
                <ArrowLeft data-icon="inline-start" strokeWidth={1.75} />
                Back to skills
              </Button>
              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Your time</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Teams on Collabze agree on time up front. Tell us how much you can give and where you are; you can
                change both later in settings.
              </p>
            </>
          )}
          <div className="mt-8">{body}</div>
        </div>
      </main>
    </div>
  )
}
