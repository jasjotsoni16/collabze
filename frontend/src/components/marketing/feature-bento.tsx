import type { ReactNode } from 'react'
import { CheckCircle2, Hash } from 'lucide-react'
import { UserAvatar } from '@/components/common/user-avatar'
import { Container } from '@/components/layout/container'
import { RoleRow } from '@/features/ideas/components/idea-card'
import { cn } from '@/lib/utils'
import { SectionHeading } from './section-heading'
import { boardPreview, chatPreview, heroIdea, sampleSkills } from './landing-content'

function Tile({ title, body, children, className }: { title: string; body: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs', className)}>
      <div className="p-6 pb-5">
        <h3 className="text-base font-semibold tracking-tight">{title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
      <div className="mt-auto border-t border-border bg-background/60 p-4 sm:p-5" aria-hidden="true">
        {children}
      </div>
    </div>
  )
}

function ChatPreview() {
  return (
    <div className="rounded-lg border border-border bg-card shadow-xs">
      <div className="flex items-center gap-1.5 border-b border-border px-3.5 py-2.5 font-mono text-xs text-muted-foreground">
        <Hash className="size-3.5" strokeWidth={1.75} />
        lecture-lens
        <span className="ml-auto flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-success" />3 online
        </span>
      </div>
      <ul className="space-y-3.5 p-3.5">
        {chatPreview.map((message) => (
          <li key={message.time} className="flex gap-2.5">
            <UserAvatar name={message.name} size="sm" />
            <div className="min-w-0">
              <p className="text-xs">
                <span className="font-medium">{message.name}</span>
                <span className="ml-2 font-mono text-muted-foreground">{message.time}</span>
              </p>
              <p className="mt-0.5 text-[0.8125rem] leading-snug text-foreground/90">{message.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function BoardColumn({ name, tasks }: { name: string; tasks: { id: number; title: string; assignee?: string }[] }) {
  return (
    <div className="min-w-0 rounded-lg bg-secondary/70 p-2">
      <p className="px-1 pb-2 font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">
        {name} <span className="text-foreground/60">{tasks.length}</span>
      </p>
      <ul className="space-y-2">
        {tasks.map((task) => (
          <li key={task.id} className="rounded-md border border-border bg-card p-2 shadow-xs sm:p-2.5">
            <p className="font-mono text-[0.6875rem] text-muted-foreground">#{task.id}</p>
            <p className="mt-0.5 text-[0.8125rem] leading-snug hyphens-auto">{task.title}</p>
            {task.assignee ? <UserAvatar name={task.assignee} size="sm" className="mt-2" /> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

function BoardPreview() {
  return (
    <div className="grid grid-cols-3 gap-2">
      <BoardColumn name="To do" tasks={boardPreview.todo} />
      <BoardColumn name="Doing" tasks={boardPreview.doing} />
      <BoardColumn name="Done" tasks={boardPreview.done} />
    </div>
  )
}

function ProfilePreview() {
  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
      <div className="flex items-center gap-3">
        <UserAvatar name="Priya Nair" size="lg" />
        <div>
          <p className="text-sm font-medium">Priya Nair</p>
          <p className="font-mono text-xs text-muted-foreground">@priya · 8 h/week</p>
        </div>
      </div>
      <p className="mt-4 font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Shipped</p>
      <ul className="mt-2 space-y-2">
        {['Commutr', 'Study Sprint'].map((project) => (
          <li key={project} className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="size-4 text-success" strokeWidth={1.75} />
            {project}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function FeatureBento() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-20 border-t border-border py-24 sm:py-28">
      <Container>
        <SectionHeading
          id="features-title"
          eyebrow="features"
          title="Everything a small team needs, and nothing it does not"
          description="Not another Jira or Slack. Four focused pieces that take a team from first message to finished project."
        />

        <div className="mt-14 grid gap-4 md:grid-cols-6">
          <Tile
            className="md:col-span-3"
            title="Structured idea posts"
            body="Roles with required skills and open slots, so the right people find you and you can compare applicants fairly."
          >
            <ul className="space-y-3.5 rounded-lg border border-border bg-card p-4 shadow-xs">
              {heroIdea.roles.map((role) => (
                <RoleRow key={role.id} role={role} />
              ))}
              <RoleRow role={{ id: 'mobile', title: 'Mobile developer', skills: [sampleSkills.flutter], slots: 2, filled: 1 }} />
            </ul>
          </Tile>

          <Tile
            className="md:col-span-3"
            title="Real-time team chat"
            body="One channel per team with history and unread counts. It opens the moment someone is accepted."
          >
            <ChatPreview />
          </Tile>

          <Tile
            className="md:col-span-4"
            title="A task board that stays small"
            body="To do, Doing, Done. Numbered tasks, one assignee each, drag to reorder, and live updates for everyone."
          >
            <BoardPreview />
          </Tile>

          <Tile
            className="md:col-span-2"
            title="Credit for what you ship"
            body="Shipped projects show on every member's profile: proof you finish things."
          >
            <ProfilePreview />
          </Tile>
        </div>
      </Container>
    </section>
  )
}
