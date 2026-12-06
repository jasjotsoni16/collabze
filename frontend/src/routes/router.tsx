import { createBrowserRouter, type RouteObject } from 'react-router'
import { MarketingLayout } from '@/components/layout/marketing-layout'
import LandingPage from '@/pages/landing-page'
import NotFoundPage from '@/pages/not-found-page'
import { RouteError } from './route-error'

/*
 * Route map.
 *   Public (marketing layout): "/" now; /explore, /login, /signup, ... arrive with their phases.
 *   Authenticated: everything under /app, added in Phase 2 behind a RequireAuth guard.
 *   Development only: /design, the living style guide. Lazy-loaded and absent from production builds.
 */

const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: '/design',
        lazy: async () => ({ Component: (await import('@/pages/design-page')).default }),
      },
    ]
  : []

export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      ...devRoutes,
      {
        element: <MarketingLayout />,
        children: [
          { index: true, element: <LandingPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
