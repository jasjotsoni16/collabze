import { Outlet } from 'react-router'
import { PageLoader } from '@/components/common/page-loader'
import { useSession } from '@/features/auth/use-session'
import { AppLayout } from './app-layout'
import { Container } from './container'
import { MarketingLayout } from './marketing-layout'

/**
 * For public pages that members also use every day (Explore, an idea): members get the app shell with its
 * sidebar, visitors get the marketing header and footer. Waits for the startup session check, so the page
 * fetches once, as the right viewer.
 */
export function AdaptiveLayout() {
  const state = useSession()
  if (state.status === 'loading') return <PageLoader />
  if (state.status === 'authenticated' && state.user.onboarded) return <AppLayout />
  return (
    <MarketingLayout>
      <Container className="py-10 sm:py-14">
        <Outlet />
      </Container>
    </MarketingLayout>
  )
}
