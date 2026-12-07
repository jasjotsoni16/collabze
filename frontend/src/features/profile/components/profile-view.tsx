import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Clock, ExternalLink, FolderGit2, Globe, Pencil, Sparkles } from 'lucide-react'
import { EmptyState } from '@/components/common/states'
import { UserAvatar } from '@/components/common/user-avatar'
import { Button } from '@/components/ui/button'
import { SkillTag } from '@/features/skills/components/skill-tag'
import { LEVEL_HINTS, LEVEL_LABELS, type SkillLevel } from '@/features/skills/types'
import { displayUrl } from '@/lib/profile-links'
import { utcOffsetLabel } from '@/lib/timezones'
import { ProjectsSection } from '@/features/teams/components/projects-section'
import type { Profile } from '../types'

const joined = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' })
const LEVEL_ORDER: SkillLevel[] = ['ADVANCED', 'INTERMEDIATE', 'BEGINNER']

function SideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-xl border border-border bg-card shadow-xs">
      <h2 className="px-4 pt-4 font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  )
}

function ProfileLink({ href, icon: Icon, label }: { href: string; icon: typeof Globe; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      // Member-supplied links: no referrer, no window.opener, and no ranking credit from us.
      rel="noopener noreferrer nofollow ugc"
      className="group flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only">{label}: </span>
      <span className="min-w-0 flex-1 truncate font-mono text-xs">{displayUrl(href)}</span>
      <ExternalLink
        className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </a>
  )
}

/** A member's public profile. `isOwn` adds edit shortcuts and turns empty sections into prompts. */
export function ProfileView({
  profile,
  isOwn,
  actions,
}: {
  profile: Profile
  isOwn: boolean
  /** Shown on other people's profiles (report, block). */
  actions?: ReactNode
}) {
  const levels = LEVEL_ORDER.map((level) => ({
    level,
    skills: profile.skills.filter((skill) => skill.level === level),
  })).filter((group) => group.skills.length > 0)
  const hasLinks = !!(profile.githubUrl || profile.portfolioUrl)

  return (
    <article aria-labelledby="profile-name">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <UserAvatar name={profile.displayName} src={profile.avatarUrl} size="xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 id="profile-name" className="font-display text-3xl font-semibold tracking-tight break-words">
                {profile.displayName}
              </h1>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                @{profile.username} · joined {joined.format(new Date(profile.memberSince))}
              </p>
            </div>
            {isOwn ? (
              <Button asChild variant="outline" size="sm">
                <Link to="/app/settings#profile">
                  <Pencil data-icon="inline-start" strokeWidth={1.75} />
                  Edit profile
                </Link>
              </Button>
            ) : (
              actions
            )}
          </div>
          {profile.bio ? (
            <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed whitespace-pre-line text-foreground/85">
              {profile.bio}
            </p>
          ) : isOwn ? (
            <p className="mt-4 text-sm text-muted-foreground">
              No bio yet.{' '}
              <Link to="/app/settings#profile" className="text-primary underline-offset-4 hover:underline">
                Add a few lines
              </Link>{' '}
              about what you build and what team you are looking for.
            </p>
          ) : null}
        </div>
      </header>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_17rem]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="skills-title">
            <h2 id="skills-title" className="text-base font-semibold tracking-tight">
              Skills
            </h2>
            {levels.length === 0 ? (
              <EmptyState
                className="mt-4 py-10"
                icon={Sparkles}
                title={isOwn ? 'Add your skills' : 'No skills listed yet'}
                description={
                  isOwn
                    ? 'Idea owners search by skill. List what you know and how well, so the right teams find you.'
                    : `${profile.displayName} has not listed any skills yet.`
                }
                action={
                  isOwn ? (
                    <Button asChild size="sm">
                      <Link to="/app/settings#skills">Add skills</Link>
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <dl className="mt-4 divide-y divide-border rounded-xl border border-border bg-card shadow-xs">
                {levels.map((group) => (
                  <div key={group.level} className="grid gap-2 px-4 py-4 sm:grid-cols-[8.5rem_1fr] sm:gap-4">
                    <dt>
                      <span className="text-sm font-medium">{LEVEL_LABELS[group.level]}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{LEVEL_HINTS[group.level]}</span>
                    </dt>
                    <dd className="flex flex-wrap content-start gap-1.5">
                      {group.skills.map((skill) => (
                        <SkillTag key={skill.id} name={skill.name} level={skill.level} />
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
          <ProjectsSection username={profile.username} isOwn={isOwn} />
        </div>

        <aside className="space-y-4">
          <SideCard title="Availability">
            <dl className="divide-y divide-border border-t border-border text-sm">
              <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  Per week
                </dt>
                <dd className="font-mono text-xs">{profile.hoursPerWeek ? `${profile.hoursPerWeek} h` : '—'}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Globe className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  Time zone
                </dt>
                <dd className="min-w-0 truncate text-right font-mono text-xs">
                  {profile.timezone ? (
                    <>
                      <span className="block truncate">{profile.timezone.replaceAll('_', ' ')}</span>
                      <span className="text-muted-foreground">{utcOffsetLabel(profile.timezone)}</span>
                    </>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
            </dl>
          </SideCard>

          {hasLinks || isOwn ? (
            <SideCard title="Links">
              {hasLinks ? (
                <div className="divide-y divide-border border-t border-border pb-1">
                  {profile.githubUrl ? <ProfileLink href={profile.githubUrl} icon={FolderGit2} label="GitHub" /> : null}
                  {profile.portfolioUrl ? (
                    <ProfileLink href={profile.portfolioUrl} icon={Globe} label="Portfolio" />
                  ) : null}
                </div>
              ) : (
                <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
                  <Link to="/app/settings#profile" className="text-primary underline-offset-4 hover:underline">
                    Add your GitHub
                  </Link>{' '}
                  so teammates can see your work.
                </p>
              )}
            </SideCard>
          ) : null}
        </aside>
      </div>
    </article>
  )
}
