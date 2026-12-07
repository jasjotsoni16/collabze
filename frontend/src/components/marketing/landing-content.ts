import type { IdeaSummary } from '@/features/ideas/types'
import type { Skill, SkillCategory } from '@/features/skills/types'

/*
 * Illustrative content for the landing page. It is rendered with the real product components
 * (IdeaCard, Badge, ...) so visitors see what Collabze actually looks like. Replaced by seeded
 * demo data from the API once showcase and seeding exist (Phase 9).
 */

/** Fixed clock so "posted 2 days ago" stays stable in the static preview. */
export const PREVIEW_NOW = new Date('2026-12-06T12:00:00Z')

/** A skill shaped like the API's, for the illustrative previews only. */
function sampleSkill(name: string, category: SkillCategory): Skill {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return { id: `sample-${slug}`, name, slug, category }
}

export const sampleSkills = {
  react: sampleSkill('React', 'FRONTEND'),
  python: sampleSkill('Python', 'LANGUAGE'),
  springBoot: sampleSkill('Spring Boot', 'BACKEND'),
  postgres: sampleSkill('PostgreSQL', 'BACKEND'),
  figma: sampleSkill('Figma', 'DESIGN'),
  uxResearch: sampleSkill('UX research', 'DESIGN'),
  flutter: sampleSkill('Flutter', 'MOBILE'),
  typescript: sampleSkill('TypeScript', 'LANGUAGE'),
}

export const heroIdea: IdeaSummary = {
  id: 'preview-lecture-lens',
  title: 'Lecture Lens: searchable transcripts for recorded lectures',
  summary:
    'Upload a lecture recording, get a timestamped transcript and jump straight to the minute your professor explained recursion.',
  stage: 'PROTOTYPE',
  status: 'OPEN',
  owner: {
    id: 'sample-aisha',
    displayName: 'Aisha Khan',
    username: 'aisha',
    avatarUrl: null,
    role: 'Frontend developer',
    strengths: [sampleSkills.react, sampleSkills.python],
  },
  roles: [
    {
      id: 'backend',
      title: 'Backend developer',
      description: null,
      skills: [sampleSkills.springBoot, sampleSkills.postgres],
      slots: 1,
      filled: 0,
    },
    {
      id: 'design',
      title: 'Product designer',
      description: null,
      skills: [sampleSkills.figma, sampleSkills.uxResearch],
      slots: 1,
      filled: 0,
    },
  ],
  stack: [sampleSkills.react, sampleSkills.typescript, sampleSkills.springBoot],
  commitment: { hoursPerWeek: 6, durationWeeks: 8, timezoneFrom: 4, timezoneTo: 9 },
  createdAt: '2026-12-04T09:30:00Z',
}

export const marqueeSkills = [
  'React',
  'Spring Boot',
  'Figma',
  'PostgreSQL',
  'TypeScript',
  'Python',
  'Flutter',
  'Node.js',
  'Kotlin',
  'Django',
  'Go',
  'Tailwind CSS',
  'Swift',
  'FastAPI',
  'UX research',
  'Machine learning',
  'Technical writing',
  'QA testing',
  'Rust',
  'Next.js',
]

export const steps = [
  {
    number: '01',
    title: 'Post',
    body: 'Pitch your idea, say what you are strong in and list the roles you need, each with the skills it requires.',
    code: 'roles: [backend, design]',
  },
  {
    number: '02',
    title: 'Match',
    body: 'Developers who have those skills find your post, check the commitment and apply with a short note.',
    code: 'apply --role backend',
  },
  {
    number: '03',
    title: 'Build',
    body: 'Accept someone and they join your team space: a live chat and a small task board, nothing more.',
    code: 'board: 4 todo · 2 doing',
  },
  {
    number: '04',
    title: 'Ship',
    body: 'Mark the project shipped. Every member gets credit on their profile for something real they finished.',
    code: 'status: SHIPPED',
  },
]

export const chatPreview = [
  { name: 'Aisha Khan', time: '19:02', body: 'Pushed the upload screen. Can someone try a 90 min recording?' },
  { name: 'Rahul Mehta', time: '19:05', body: 'On it. Transcription endpoint is live on the dev branch too.' },
  { name: 'Lin Zhou', time: '19:11', body: 'New timestamp chips are in Figma, linking in #12.' },
]

export const boardPreview = {
  todo: [{ id: 14, title: 'Search across transcripts' }],
  doing: [
    { id: 12, title: 'Timestamp chips', assignee: 'Lin Zhou' },
    { id: 9, title: 'Transcription worker', assignee: 'Rahul Mehta' },
  ],
  done: [{ id: 7, title: 'Upload recordings' }],
}

export const showcaseProjects = [
  {
    name: 'Shelfie',
    pitch: 'Scan a book barcode, see which friends already own it and borrow instead of buying.',
    stack: ['Flutter', 'Firebase', 'Figma'],
    team: ['Maya Ortiz', 'Dev Patel', 'Sara Lindqvist'],
    weeks: 7,
  },
  {
    name: 'Commutr',
    pitch: 'Turns your daily commute into a weekly CO₂ report and suggests a greener route.',
    stack: ['React', 'Spring Boot', 'PostgreSQL'],
    team: ['Omar Haddad', 'Priya Nair'],
    weeks: 6,
  },
  {
    name: 'Rubber Duck',
    pitch: 'A VS Code extension that explains failing tests in plain English before you ask for help.',
    stack: ['TypeScript', 'Node.js', 'Python'],
    team: ['Jonas Weber', 'Aiko Tanaka', 'Leo Martins', 'Nia Brooks'],
    weeks: 9,
  },
]

export const faqs = [
  {
    question: 'Is Collabze free?',
    answer:
      'Yes. Posting ideas, applying, team chat and the task board are free. Collabze is a place to build portfolio projects, not a marketplace, so there are no payments anywhere.',
  },
  {
    question: 'Can someone steal my idea?',
    answer:
      'Everyone sees only the title, a short pitch and the roles you need. Your full plan, chat and board are visible only to people you accept onto the team.',
  },
  {
    question: 'What if a teammate disappears?',
    answer:
      'Members who are inactive for 7 days are flagged on the team page. As the owner you can remove them and reopen their role, so the project keeps moving.',
  },
  {
    question: 'Do I need to be experienced to join?',
    answer:
      'No. Each role lists the skills it needs and every profile shows skill levels and weekly availability, so beginners can find teams that match where they are.',
  },
  {
    question: 'How does the team work together?',
    answer:
      'Every team gets one real-time chat channel and a simple board with To do, In progress and Done. It is deliberately small: enough to coordinate, not a project-management tool.',
  },
  {
    question: 'Can I join more than one project?',
    answer:
      'Yes, but the hours each project asks for are shown up front. Commit to what you can actually finish, because shipped projects are what count on your profile.',
  },
]
