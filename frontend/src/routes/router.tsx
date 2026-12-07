import type { ComponentType } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { MarketingLayout } from '@/components/layout/marketing-layout'
import { PageLoader } from '@/components/common/page-loader'
import LandingPage from '@/pages/landing-page'
import NotFoundPage from '@/pages/not-found-page'
import { GuestOnly, RequireAuth } from './guards'
import { RouteError } from './route-error'

/*
 * Route map.
 *   Public (marketing layout): "/".
 *   Public, adaptive (app shell for members, marketing shell for visitors): /explore, /ideas/:id.
 *   Auth pages (split layout): sign-in and sign-up for guests only; email links work in any state.
 *   Onboarding: signed in, not yet onboarded.
 *   App (/app/*): signed in and onboarded.
 *   Development only: /design, the living style guide. Lazy-loaded and absent from production builds.
 *
 * Pages behind the landing page are lazy-loaded, so first-time visitors only download the marketing page.
 */

const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
})

const appLayout = async () => ({ Component: (await import('@/components/layout/app-layout')).AppLayout })
const adaptiveLayout = async () => ({
  Component: (await import('@/components/layout/adaptive-layout')).AdaptiveLayout,
})

const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: '/design', lazy: page(() => import('@/pages/design-page')) }]
  : []

export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    // Shown while a lazy page loads on the very first navigation.
    hydrateFallbackElement: <PageLoader />,
    children: [
      ...devRoutes,
      {
        element: <GuestOnly />,
        children: [
          { path: '/login', lazy: page(() => import('@/pages/auth/login-page')) },
          { path: '/signup', lazy: page(() => import('@/pages/auth/signup-page')) },
        ],
      },
      { path: '/verify-email', lazy: page(() => import('@/pages/auth/verify-email-page')) },
      { path: '/forgot-password', lazy: page(() => import('@/pages/auth/forgot-password-page')) },
      { path: '/reset-password', lazy: page(() => import('@/pages/auth/reset-password-page')) },
      {
        element: <RequireAuth allowNotOnboarded />,
        children: [{ path: '/onboarding', lazy: page(() => import('@/pages/auth/onboarding-page')) }],
      },
      {
        path: '/app',
        element: <RequireAuth />,
        children: [
          {
            lazy: appLayout,
            children: [
              { index: true, lazy: page(() => import('@/pages/app/dashboard-page')) },
              { path: 'ideas', lazy: page(() => import('@/pages/app/ideas/my-ideas-page')) },
              { path: 'ideas/new', lazy: page(() => import('@/pages/app/ideas/new-idea-page')) },
              { path: 'ideas/:id/edit', lazy: page(() => import('@/pages/app/ideas/edit-idea-page')) },
              { path: 'applications', lazy: page(() => import('@/pages/app/applications/my-applications-page')) },
              { path: 'teams', lazy: page(() => import('@/pages/app/teams/my-teams-page')) },
              {
                path: 'teams/:id',
                lazy: page(() => import('@/pages/app/teams/team-page')),
                children: [
                  { index: true, element: <Navigate to="chat" replace /> },
                  { path: 'chat', lazy: page(() => import('@/pages/app/teams/team-chat-page')) },
                  { path: 'tasks', lazy: page(() => import('@/pages/app/teams/team-tasks-page')) },
                  { path: 'members', lazy: page(() => import('@/pages/app/teams/team-members-page')) },
                  { path: 'activity', lazy: page(() => import('@/pages/app/teams/team-activity-page')) },
                ],
              },
              { path: 'notifications', lazy: page(() => import('@/pages/app/notifications/notifications-page')) },
              { path: 'profile/:username', lazy: page(() => import('@/pages/app/profile-page')) },
              { path: 'settings', lazy: page(() => import('@/pages/app/settings-page')) },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
      {
        lazy: adaptiveLayout,
        children: [
          { path: '/explore', lazy: page(() => import('@/pages/explore-page')) },
          { path: '/ideas/:id', lazy: page(() => import('@/pages/idea-page')) },
        ],
      },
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
