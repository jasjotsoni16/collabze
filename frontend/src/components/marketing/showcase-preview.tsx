import { UserAvatar } from '@/components/common/user-avatar'
import { Container } from '@/components/layout/container'
import { Badge } from '@/components/ui/badge'
import { SectionHeading } from './section-heading'
import { showcaseProjects } from './landing-content'

export function ShowcasePreview() {
  return (
    <section aria-labelledby="showcase-title" className="py-24 sm:py-28">
      <Container>
        <SectionHeading
          id="showcase-title"
          eyebrow="what teams ship"
          title="Small projects, actually finished"
          description="The kind of projects teams build here: scoped to a few weeks, built by two to four people, and shipped."
        />
        <ul className="mt-14 grid gap-4 md:grid-cols-3">
          {showcaseProjects.map((project) => (
            <li key={project.name} className="flex flex-col rounded-xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold tracking-tight">{project.name}</h3>
                <Badge variant="success">shipped</Badge>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{project.pitch}</p>
              <ul className="mt-4 mb-6 flex flex-wrap gap-1.5" aria-label={`${project.name} tech stack`}>
                {project.stack.map((skill) => (
                  <li key={skill}>
                    <Badge variant="skill">{skill}</Badge>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex items-center justify-between border-t border-border pt-4">
                <div role="group" className="flex -space-x-1.5" aria-label={`Team: ${project.team.join(', ')}`}>
                  {project.team.map((member) => (
                    <UserAvatar key={member} name={member} size="md" className="ring-2 ring-card" />
                  ))}
                </div>
                <span className="font-mono text-xs text-muted-foreground">{project.weeks} weeks</span>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-6 font-mono text-xs text-muted-foreground">example projects</p>
      </Container>
    </section>
  )
}
