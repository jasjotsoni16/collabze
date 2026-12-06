import type { ReactNode } from 'react'
import { Logo } from '@/components/common/logo'
import { heroIdea } from '@/components/marketing/landing-content'
import { CommitmentLine, RoleRow } from '@/features/ideas/components/idea-card'

interface AuthLayoutProps {
  title: string
  description?: ReactNode
  children: ReactNode
  /** Links under the form, e.g. "Already have an account? Sign in". */
  footer?: ReactNode
}

/**
 * Split layout for sign-up, sign-in and account recovery: the form on the left, and on large screens a
 * reminder of what the account is for, built from the same components the product uses.
 */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm shadow-md focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Logo className="self-start" />
        <main id="main" className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
            {description ? <div className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</div> : null}
            <div className="mt-8">{children}</div>
            {footer ? <div className="mt-8 text-sm text-muted-foreground">{footer}</div> : null}
          </div>
        </main>
      </div>

      <aside
        aria-hidden="true"
        className="relative hidden overflow-hidden border-l border-border bg-secondary/60 lg:flex lg:flex-col lg:justify-center lg:px-14 xl:px-20"
      >
        <div className="bg-dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_80%_70%_at_50%_50%,black,transparent)]" />
        <div className="relative max-w-md">
          <p className="font-mono text-xs text-muted-foreground">// how teams start here</p>
          <p className="mt-3 font-display text-3xl leading-tight font-semibold tracking-tight text-balance">
            Every role, skill and weekly commitment is agreed before anyone writes code.
          </p>
          <div className="mt-10 rounded-xl border border-border bg-card shadow-md">
            <div className="px-5 pt-4 pb-1">
              <p className="text-sm font-semibold tracking-tight">{heroIdea.title}</p>
            </div>
            <ul className="space-y-3.5 px-5 py-4">
              {heroIdea.roles.map((role) => (
                <RoleRow key={role.id} role={role} />
              ))}
            </ul>
            <div className="rounded-b-xl border-t border-border bg-secondary/50 px-5 py-3.5">
              <CommitmentLine commitment={heroIdea.commitment} />
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
