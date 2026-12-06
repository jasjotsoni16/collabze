import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { PageLoader } from '@/components/common/page-loader'
import { useSession } from '@/features/auth/use-session'
import { safeNextPath } from '@/lib/forms'

/**
 * Signed-in area. Signed-out visitors go to /login and come back to the same page afterwards;
 * accounts that have not finished onboarding are sent there first.
 */
export function RequireAuth({ allowNotOnboarded = false }: { allowNotOnboarded?: boolean }) {
  const state = useSession()
  const location = useLocation()

  if (state.status === 'loading') return <PageLoader />
  if (state.status === 'anonymous') {
    const next = `${location.pathname}${location.search}`
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }
  if (!state.user.onboarded && !allowNotOnboarded) return <Navigate to="/onboarding" replace />
  return <Outlet />
}

/** Sign-in and sign-up pages: someone already signed in goes straight to the app. */
export function GuestOnly() {
  const state = useSession()
  const [searchParams] = useSearchParams()

  if (state.status === 'loading') return <PageLoader />
  if (state.status === 'authenticated') {
    return <Navigate to={state.user.onboarded ? safeNextPath(searchParams.get('next'), '/app') : '/onboarding'} replace />
  }
  return <Outlet />
}
