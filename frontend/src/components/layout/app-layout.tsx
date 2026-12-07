import { useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useNavigate } from 'react-router'
import {
  Bell,
  Compass,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  Plus,
  Send,
  Settings,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { Logo } from '@/components/common/logo'
import { UserAvatar } from '@/components/common/user-avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { session } from '@/features/auth/session'
import { useCurrentUser } from '@/features/auth/use-session'
import { useUnreadCount } from '@/features/notifications/api'
import { UnreadBadge } from '@/features/notifications/components/unread-badge'
import { useLiveUpdates } from '@/realtime/live-updates'
import { unreadLabel } from '@/features/notifications/describe'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  /** Unread count shown after the label. */
  badge?: number
}

/* Sidebar sections from the brief (Discover, My work, Personal). Only destinations that exist are listed. */
function navSections(username: string, unread: number | undefined): { title: string; items: NavItem[] }[] {
  return [
    {
      title: 'Discover',
      items: [
        { to: '/explore', label: 'Explore ideas', icon: Compass },
        { to: '/app/ideas/new', label: 'Post an idea', icon: Plus },
      ],
    },
    {
      title: 'My work',
      items: [
        { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/app/ideas', label: 'My ideas', icon: Lightbulb, end: true },
        { to: '/app/applications', label: 'My applications', icon: Send },
        { to: '/app/teams', label: 'My teams', icon: UsersRound },
      ],
    },
    {
      title: 'Personal',
      items: [
        { to: '/app/notifications', label: 'Notifications', icon: Bell, badge: unread },
        { to: `/app/profile/${username}`, label: 'Profile', icon: UserRound },
        { to: '/app/settings', label: 'Settings', icon: Settings },
      ],
    },
  ]
}

function useSignOut() {
  const navigate = useNavigate()
  return async () => {
    // Leave /app first, so the auth guard does not bounce to /login when the session ends.
    navigate('/', { replace: true })
    await session.signOut()
  }
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const user = useCurrentUser()
  const unread = useUnreadCount()
  return (
    <nav aria-label="App" className="space-y-6">
      {navSections(user.username, unread.data).map((section) => (
        <div key={section.title}>
          <p className="px-2.5 pb-1.5 font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">
            {section.title}
          </p>
          <ul className="space-y-0.5">
            {section.items.map(({ to, label, icon: Icon, end, badge }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  aria-label={badge ? `${label}, ${badge} unread` : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      isActive
                        ? 'bg-card font-medium text-foreground shadow-xs ring-1 ring-border'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                    )
                  }
                >
                  <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  {label}
                  <UnreadBadge count={badge} className="ml-auto" />
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function UserMenu({ align = 'start' }: { align?: 'start' | 'end' }) {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const signOut = useSignOut()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex w-full min-w-0 items-center gap-2.5 rounded-md p-1.5 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={`Account menu for ${user.displayName}`}
        >
          <UserAvatar name={user.displayName} src={user.avatarUrl} size="md" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.displayName}</span>
            <span className="block truncate font-mono text-xs text-muted-foreground">@{user.username}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} side="top" className="w-56">
        <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate(`/app/profile/${user.username}`)}>
          <UserRound strokeWidth={1.75} aria-hidden="true" />
          Your profile
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate('/app/settings')}>
          <Settings strokeWidth={1.75} aria-hidden="true" />
          Settings
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut strokeWidth={1.75} aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The bell in the small-screen top bar, so new notifications show without opening the menu. */
function MobileBell() {
  const unread = useUnreadCount()
  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link to="/app/notifications" aria-label={unreadLabel(unread.data)}>
        <Bell strokeWidth={1.75} />
        <UnreadBadge count={unread.data} className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 text-[0.625rem]" />
      </Link>
    </Button>
  )
}

/** Signed-in area: sidebar on large screens, a top bar with a menu on small ones. */
export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const user = useCurrentUser()
  const signOut = useSignOut()
  useLiveUpdates()

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm shadow-md focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-secondary/40 px-3 py-4 lg:flex">
        <Logo className="px-2.5" />
        <div className="mt-8 flex-1">
          <SidebarNav />
        </div>
        <UserMenu />
      </aside>

      <header className="sticky top-0 z-30 border-b border-border bg-background lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo />
          <div className="flex items-center gap-1">
            <MobileBell />
            <Button
              variant="ghost"
              size="icon"
              aria-expanded={mobileOpen}
              aria-controls="app-mobile-nav"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileOpen((open) => !open)}
            >
              <Menu />
            </Button>
          </div>
        </div>
        {mobileOpen ? (
          <div id="app-mobile-nav" className="space-y-4 border-t border-border px-3 py-4">
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
            <div className="flex items-center gap-2.5 border-t border-border px-1 pt-4">
              <UserAvatar name={user.displayName} src={user.avatarUrl} size="md" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{user.displayName}</span>
                <span className="block truncate font-mono text-xs text-muted-foreground">@{user.username}</span>
              </span>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                <LogOut data-icon="inline-start" strokeWidth={1.75} />
                Sign out
              </Button>
            </div>
          </div>
        ) : null}
      </header>

      <main id="main" className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="max-w-5xl">
          {user.demo ? (
            <p className="mb-6 rounded-lg border border-border bg-warning-soft px-4 py-2.5 text-sm text-foreground">
              <span className="font-medium">You are in the shared demo account.</span> Other visitors see what you
              change here. Sign out and create an account to post ideas of your own.
            </p>
          ) : null}
          <Outlet />
        </div>
      </main>
      <ScrollRestoration />
    </div>
  )
}
