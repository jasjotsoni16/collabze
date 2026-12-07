import { useEffect, useState, type ReactNode } from 'react'
import { ArrowRight, Inbox, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Logo } from '@/components/common/logo'
import { FormAlert } from '@/components/common/form-alert'
import { PasswordInput } from '@/components/common/password-input'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { UserAvatar } from '@/components/common/user-avatar'
import { Container } from '@/components/layout/container'
import { PREVIEW_NOW, heroIdea } from '@/components/marketing/landing-content'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { ApplicationCard } from '@/features/applications/components/application-inbox'
import { ApplicationStatusBadge } from '@/features/applications/components/application-status-badge'
import type { ApplicationStatus, ReceivedApplication } from '@/features/applications/types'
import { ChatComposer } from '@/features/chat/components/chat-composer'
import { ChatMessageItem } from '@/features/chat/components/chat-message-item'
import type { ChatMessage } from '@/features/chat/types'
import { IdeaCard } from '@/features/ideas/components/idea-card'
import { ReportDialog } from '@/features/safety/components/report-dialog'
import type { ReportTarget } from '@/features/safety/types'
import { TaskCard } from '@/features/tasks/components/task-card'
import type { Task } from '@/features/tasks/types'
import { NotificationItem } from '@/features/notifications/components/notification-item'
import { UnreadBadge } from '@/features/notifications/components/unread-badge'
import type { AppNotification } from '@/features/notifications/types'
import { IdeaStatusBadge } from '@/features/ideas/components/idea-status-badge'
import type { IdeaStatus } from '@/features/ideas/types'
import { SkillMultiSelect } from '@/features/skills/components/skill-multi-select'
import { Pagination } from '@/components/common/pagination'
import { SkillPicker } from '@/features/skills/components/skill-picker'
import { SkillLevelMeter, SkillTag } from '@/features/skills/components/skill-tag'
import { LEVEL_LABELS, LEVELS, type Skill, type SkillChoice } from '@/features/skills/types'

/*
 * Living style guide (development only, route /design).
 * Every token and component state in one place, so visual drift is easy to spot.
 */

const colorTokens = [
  { name: 'background', className: 'bg-background', note: 'warm paper' },
  { name: 'card', className: 'bg-card', note: 'raised surfaces' },
  { name: 'foreground', className: 'bg-foreground', note: 'ink' },
  { name: 'muted-foreground', className: 'bg-muted-foreground', note: 'secondary text' },
  { name: 'secondary', className: 'bg-secondary', note: 'quiet fills' },
  { name: 'accent', className: 'bg-accent', note: 'hover surface (not brand)' },
  { name: 'border', className: 'bg-border', note: '1px lines' },
  { name: 'input', className: 'bg-input', note: 'field borders' },
  { name: 'primary', className: 'bg-primary', note: 'the one accent' },
  { name: 'primary-soft', className: 'bg-primary-soft', note: 'selection, soft badge' },
  { name: 'success', className: 'bg-success', note: 'status only' },
  { name: 'warning', className: 'bg-warning', note: 'status only' },
  { name: 'destructive', className: 'bg-destructive', note: 'status only' },
]

/** A slice of the real list, enough to show the picker's states without a backend. */
const sampleSkills: Skill[] = [
  { id: 'ts', name: 'TypeScript', slug: 'typescript', category: 'LANGUAGE' },
  { id: 'java', name: 'Java', slug: 'java', category: 'LANGUAGE' },
  { id: 'react', name: 'React', slug: 'react', category: 'FRONTEND' },
  { id: 'tailwind', name: 'Tailwind CSS', slug: 'tailwind-css', category: 'FRONTEND' },
  { id: 'spring', name: 'Spring Boot', slug: 'spring-boot', category: 'BACKEND' },
  { id: 'pg', name: 'PostgreSQL', slug: 'postgresql', category: 'BACKEND' },
  { id: 'figma', name: 'Figma', slug: 'figma', category: 'DESIGN' },
  { id: 'ux', name: 'UX research', slug: 'ux-research', category: 'DESIGN' },
]

function SkillPickerDemo() {
  const [value, setValue] = useState<SkillChoice[]>([
    { skillId: 'react', level: 'ADVANCED' },
    { skillId: 'figma', level: 'BEGINNER' },
  ])
  return <SkillPicker skills={sampleSkills} value={value} onChange={setValue} />
}

const STATUSES: IdeaStatus[] = ['OPEN', 'TEAM_FORMING', 'IN_PROGRESS', 'SHIPPED', 'ABANDONED']

const APPLICATION_STATUSES: ApplicationStatus[] = ['PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN']

/** What an owner sees in the Applications panel; the buttons call the API, so they fail here. */
const sampleApplication: ReceivedApplication = {
  id: 'design-application',
  roleId: 'design-role',
  roleTitle: 'Backend developer',
  message:
    'I have built two Spring Boot services with Postgres and would love to own the sync API. Weekday evenings in CET work best for me.',
  status: 'PENDING',
  createdAt: new Date(PREVIEW_NOW.getTime() - 3 * 3_600_000).toISOString(),
  decidedAt: null,
  applicant: {
    id: 'design-user',
    username: 'arjun',
    displayName: 'Arjun Rao',
    avatarUrl: null,
    timezone: 'Europe/Berlin',
    hoursPerWeek: 8,
    skills: [
      { id: 'spring', name: 'Spring Boot', level: 'ADVANCED' },
      { id: 'pg', name: 'PostgreSQL', level: 'INTERMEDIATE' },
      { id: 'react', name: 'React', level: 'BEGINNER' },
    ],
    matchingSkillIds: ['spring', 'pg'],
  },
}

const sampleNotifications: AppNotification[] = [
  {
    id: 'design-n1',
    type: 'APPLICATION_RECEIVED',
    actor: { id: 'design-user', username: 'arjun', displayName: 'Arjun Rao', avatarUrl: null },
    payload: { ideaId: 'design-idea', ideaTitle: 'Lecture Lens', roleTitle: 'Backend developer' },
    read: false,
    createdAt: new Date(PREVIEW_NOW.getTime() - 20 * 60_000).toISOString(),
  },
  {
    id: 'design-n2',
    type: 'IDEA_SHIPPED',
    actor: { id: 'design-owner', username: 'riya', displayName: 'Riya Sharma', avatarUrl: null },
    payload: { ideaId: 'design-idea', ideaTitle: 'Habit garden', teamId: 'design-team' },
    read: true,
    createdAt: new Date(PREVIEW_NOW.getTime() - 26 * 3_600_000).toISOString(),
  },
]

const designRiya = { id: 'design-owner', username: 'riya', displayName: 'Riya Sharma', avatarUrl: null }
const designArjun = { id: 'design-user', username: 'arjun', displayName: 'Arjun Rao', avatarUrl: null }
const minutesAgo = (minutes: number) => new Date(PREVIEW_NOW.getTime() - minutes * 60_000).toISOString()
const chatSample = (id: string, sender: ChatMessage['sender'], body: string | null, minutes: number, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  teamId: 'design-team',
  sender,
  body,
  createdAt: minutesAgo(minutes),
  editedAt: null,
  deleted: false,
  ...extra,
})
// Rows as the chat log shows them: a run from one person, an edited message, your own (editable) and a deleted one.
const sampleChat: { message: ChatMessage; startsGroup: boolean }[] = [
  { message: chatSample('design-c1', designRiya, 'Welcome aboard! The repo invite is on its way.', 40), startsGroup: true },
  { message: chatSample('design-c2', designRiya, 'Standup at 6 pm IST works for everyone?', 39, { editedAt: minutesAgo(38) }), startsGroup: false },
  { message: chatSample('design-c3', designArjun, 'Works for me. I will start with the API schema.', 5), startsGroup: true },
  { message: chatSample('design-c4', designArjun, null, 4, { deleted: true }), startsGroup: false },
]

const taskSample = (number: number, title: string, extra: Partial<Task> = {}): Task => ({
  id: `design-task-${number}`,
  teamId: 'design-team',
  number,
  title,
  description: null,
  status: 'TODO',
  assignee: null,
  createdBy: designRiya,
  position: 'i',
  dueDate: null,
  version: 0,
  createdAt: minutesAgo(600),
  updatedAt: minutesAgo(600),
  ...extra,
})
// Cards in their states: plain, assigned with a due date, overdue, done.
const sampleTasks: Task[] = [
  taskSample(3, 'Pick a name for the bot'),
  taskSample(7, 'Write the transcript API with pagination', { assignee: designArjun, dueDate: '2026-12-20' }),
  taskSample(9, 'Fix the upload timeout', { status: 'IN_PROGRESS', assignee: designRiya, dueDate: '2026-11-30' }),
  taskSample(1, 'Sketch the schema', { status: 'DONE', assignee: designArjun }),
]

function SkillMultiSelectDemo({ skills }: { skills: Skill[] }) {
  const [value, setValue] = useState<string[]>(skills.slice(0, 2).map((skill) => skill.id))
  return <SkillMultiSelect label="Skills for the demo role" skills={skills} value={value} onChange={setValue} max={4} />
}

/** The report dialog; sending goes to the real API (a dev session may refuse it). */
function ReportDemo() {
  const [target, setTarget] = useState<ReportTarget | null>(null)
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => setTarget({ type: 'IDEA', id: 'preview-idea', label: 'this idea' })}>
        Report an idea
      </Button>
      <Button variant="outline" onClick={() => setTarget({ type: 'USER', id: 'preview-user', label: 'Arjun Rao' })}>
        Report a member
      </Button>
      <ReportDialog target={target} onClose={() => setTarget(null)} />
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border py-12">
      <h2 className="font-mono text-xs tracking-wider text-muted-foreground uppercase">{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  )
}

export default function DesignPage() {
  useEffect(() => {
    document.title = 'Design system · Collabze'
  }, [])

  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-10">
        <div>
          <Logo />
          <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight">Design system</h1>
          <p className="mt-2 text-muted-foreground">Tokens and components. Development only.</p>
        </div>
        <code className="rounded-md border border-border bg-card px-2 py-1 font-mono text-xs">src/index.css → @theme</code>
      </header>

      <Section title="Colour">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {colorTokens.map((token) => (
            <li key={token.name}>
              <div className={`h-16 rounded-lg border border-border ${token.className}`} />
              <p className="mt-2 font-mono text-xs">{token.name}</p>
              <p className="text-xs text-muted-foreground">{token.note}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Typography">
        <div className="space-y-6">
          <div>
            <p className="font-mono text-xs text-muted-foreground">font-display · Bricolage Grotesque</p>
            <p className="font-display text-5xl font-semibold tracking-tight">Find your missing teammate</p>
          </div>
          <div>
            <p className="font-mono text-xs text-muted-foreground">font-sans · Geist</p>
            <p className="text-2xl font-semibold tracking-tight">Section title, 24 / semibold</p>
            <p className="text-base">Body text, 16 / regular. Used for paragraphs and form labels.</p>
            <p className="text-sm text-muted-foreground">Secondary text, 14 / muted.</p>
          </div>
          <div>
            <p className="font-mono text-xs text-muted-foreground">font-mono · Geist Mono</p>
            <p className="font-mono text-sm">#12 · Spring Boot · 19:05 · 6 h/week</p>
          </div>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="ink">Ink</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Remove member</Button>
            <Button variant="link">Link</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg">
              Post an idea <ArrowRight data-icon="inline-end" />
            </Button>
            <Button>
              <Plus data-icon="inline-start" /> New task
            </Button>
            <Button size="sm">Small</Button>
            <Button size="xs">Extra small</Button>
            <Button size="icon" variant="outline" aria-label="Add">
              <Plus />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled>Disabled</Button>
            <Button disabled>
              <Loader2 className="animate-spin" data-icon="inline-start" /> Saving…
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Form fields">
        <div className="grid max-w-2xl gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="ds-title">Idea title</Label>
            <Input id="ds-title" placeholder="Lecture Lens" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ds-hours">Hours per week</Label>
            <Input id="ds-hours" aria-invalid="true" aria-describedby="ds-hours-error" defaultValue="0" />
            <p id="ds-hours-error" className="text-sm text-destructive">
              Must be between 1 and 40
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ds-disabled">Username</Label>
            <Input id="ds-disabled" disabled defaultValue="aisha" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="ds-note">Note to the owner</Label>
            <Textarea id="ds-note" placeholder="Why you are a good fit for this role" />
          </div>
          <Field>
            <FieldLabel htmlFor="ds-password">Password (Field + PasswordInput)</FieldLabel>
            <PasswordInput id="ds-password" defaultValue="hunter22" aria-describedby="ds-password-hint" />
            <FieldDescription id="ds-password-hint">At least 8 characters.</FieldDescription>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="ds-zone">Time zone (NativeSelect)</FieldLabel>
            <NativeSelect id="ds-zone" className="w-full" aria-invalid="true" aria-describedby="ds-zone-error">
              <NativeSelectOption value="Asia/Kolkata">Asia/Kolkata (UTC+5:30)</NativeSelectOption>
              <NativeSelectOption value="Europe/Berlin">Europe/Berlin (UTC+1)</NativeSelectOption>
            </NativeSelect>
            <FieldError id="ds-zone-error">Choose a time zone from the list.</FieldError>
          </Field>
        </div>
      </Section>

      <Section title="Form alerts (whole-form messages)">
        <div className="grid max-w-2xl gap-3">
          <FormAlert>Email or password is incorrect.</FormAlert>
          <FormAlert variant="info" title="Confirm your email first">
            Open the link we emailed you, or send a new one.
          </FormAlert>
          <FormAlert variant="success" title="Check your inbox">
            If an account exists for riya@example.com, a reset link is on its way.
          </FormAlert>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>default</Badge>
          <Badge variant="secondary">secondary</Badge>
          <Badge variant="outline">outline</Badge>
          <Badge variant="skill">Spring Boot</Badge>
          <Badge variant="success">accepted</Badge>
          <Badge variant="warning">inactive 8 days</Badge>
          <Badge variant="destructive">rejected</Badge>
        </div>
      </Section>

      <Section title="Skills">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-6">
            <div className="flex flex-wrap gap-1.5">
              <SkillTag name="Spring Boot" level="ADVANCED" />
              <SkillTag name="React" level="INTERMEDIATE" />
              <SkillTag name="Figma" level="BEGINNER" />
              <SkillTag name="PostgreSQL" />
            </div>
            <dl className="space-y-2 text-sm">
              {LEVELS.map((level) => (
                <div key={level} className="flex items-center gap-3">
                  <dt className="w-24 text-muted-foreground">{LEVEL_LABELS[level]}</dt>
                  <dd>
                    <SkillLevelMeter level={level} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <SkillPickerDemo />
        </div>
      </Section>

      <Section title="Ideas">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <div>
              <p className="mb-2 font-mono text-xs text-muted-foreground">Status badges</p>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((status) => (
                  <IdeaStatusBadge key={status} status={status} />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 font-mono text-xs text-muted-foreground">Skill multi-select (max 4)</p>
              <SkillMultiSelectDemo skills={sampleSkills} />
            </div>
            <div>
              <p className="mb-2 font-mono text-xs text-muted-foreground">Pagination</p>
              <Pagination page={1} totalPages={4} hrefFor={(page) => `/design?page=${page + 1}`} />
            </div>
          </div>
          <IdeaCard idea={{ ...heroIdea, status: 'TEAM_FORMING' }} href="/design" now={PREVIEW_NOW} />
        </div>
      </Section>

      <Section title="Applications">
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <p className="mb-2 font-mono text-xs text-muted-foreground">Status badges</p>
            <div className="flex flex-wrap gap-2">
              {APPLICATION_STATUSES.map((status) => (
                <ApplicationStatusBadge key={status} status={status} />
              ))}
            </div>
          </div>
          <ul>
            <ApplicationCard application={sampleApplication} ideaId="design-idea" now={PREVIEW_NOW} />
          </ul>
        </div>
      </Section>

      <Section title="Notifications">
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <p className="mb-2 font-mono text-xs text-muted-foreground">Unread badge (1, 12, 120)</p>
            <div className="flex items-center gap-3">
              <UnreadBadge count={1} />
              <UnreadBadge count={12} />
              <UnreadBadge count={120} />
            </div>
          </div>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs">
            {sampleNotifications.map((item) => (
              <NotificationItem key={item.id} notification={item} now={PREVIEW_NOW} />
            ))}
          </ul>
        </div>
      </Section>

      <Section title="Chat">
        <div className="grid gap-6 lg:grid-cols-2">
          <ul className="rounded-xl border border-border bg-card px-2 pb-3 shadow-xs">
            {sampleChat.map(({ message, startsGroup }) => (
              <ChatMessageItem
                key={message.id}
                message={message}
                startsGroup={startsGroup}
                isMine={message.sender?.id === designArjun.id}
                canModerate={false}
                now={PREVIEW_NOW}
                onEdit={async () => toast.success('Edit saved (preview)')}
                onDelete={() => toast('Delete asks for confirmation in the app')}
                onReport={() => toast('Opens the report dialog in the app')}
              />
            ))}
          </ul>
          <div className="space-y-2">
            <p className="font-mono text-xs text-muted-foreground">Composer (Enter sends, Shift+Enter adds a line)</p>
            <ChatComposer placeholder="Message Lecture Lens" onSend={async (body) => toast.success(`Sent: ${body}`)} />
          </div>
        </div>
      </Section>

      <Section title="Tasks">
        <div className="grid max-w-3xl gap-3 sm:grid-cols-2">
          {sampleTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              now={PREVIEW_NOW}
              onOpen={() => toast('Opens the task dialog in the app')}
              onMoveTo={(_, status) => toast(`Moves to ${status} in the app`)}
            />
          ))}
        </div>
      </Section>

      <Section title="Safety (report)">
        <ReportDemo />
      </Section>

      <Section title="Cards">
        <div className="grid gap-6 lg:grid-cols-2">
          <IdeaCard idea={heroIdea} now={PREVIEW_NOW} action={<Button size="sm">Apply</Button>} />
          <Card>
            <CardHeader>
              <CardTitle>Plain card</CardTitle>
              <CardDescription>For settings groups and simple panels.</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-3">
              <UserAvatar name="Aisha Khan" />
              <UserAvatar name="Rahul Mehta" size="lg" />
              <UserAvatar name="Lin Zhou" size="sm" />
              <UserAvatar name="Riya Sharma" size="xl" />
            </CardContent>
          </Card>
        </div>
      </Section>

      <Section title="States: loading, empty, error">
        <div className="grid gap-6 lg:grid-cols-3">
          <ListSkeleton rows={2} />
          <EmptyState
            icon={Inbox}
            title="No applications yet"
            description="When someone applies to one of your roles, they will show up here."
            action={<Button size="sm">Share your idea</Button>}
          />
          <ErrorState message="Could not reach Collabze. Check your connection and try again." onRetry={() => toast('Retrying…')} />
        </div>
      </Section>

      <Section title="Feedback (toasts)">
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => toast.success('Application sent')}>
            Success
          </Button>
          <Button variant="outline" onClick={() => toast.error('This role is already full')}>
            Error
          </Button>
          <Button variant="outline" onClick={() => toast.info('Rahul joined the team')}>
            Info
          </Button>
        </div>
      </Section>

      <Section title="Radius and shadow">
        <div className="flex flex-wrap gap-6">
          {(['shadow-xs', 'shadow-sm', 'shadow-md', 'shadow-lg'] as const).map((shadow) => (
            <div key={shadow} className={`flex size-28 items-end rounded-xl border border-border bg-card p-3 ${shadow}`}>
              <span className="font-mono text-xs">{shadow}</span>
            </div>
          ))}
        </div>
      </Section>
    </Container>
  )
}
