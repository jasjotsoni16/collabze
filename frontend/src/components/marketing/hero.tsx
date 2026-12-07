import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { UserAvatar } from '@/components/common/user-avatar'
import { Container } from '@/components/layout/container'
import { Button } from '@/components/ui/button'
import { IdeaCard } from '@/features/ideas/components/idea-card'
import { PREVIEW_NOW, heroIdea } from './landing-content'

/**
 * The one animation in the hero: an application arriving on the idea card,
 * which is the moment Collabze exists for. Motion skips the movement for reduced-motion users.
 */
function ApplicationToast() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.1, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="absolute -bottom-20 left-4 right-4 flex items-center gap-3 rounded-lg border border-border bg-popover p-3 shadow-lg sm:-bottom-16 sm:-left-10 sm:right-auto sm:w-[22rem]"
      role="status"
    >
      <UserAvatar name="Rahul Mehta" size="md" />
      <div className="min-w-0 text-sm">
        <p>
          <span className="font-medium">Rahul Mehta</span>
          <span className="text-muted-foreground"> applied for </span>
          <span className="font-medium">Backend developer</span>
        </p>
        <p className="mt-0.5 font-mono text-xs text-success">matches Spring Boot · PostgreSQL</p>
      </div>
    </motion.div>
  )
}

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="bg-dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_70%_40%,black,transparent)]"
      />
      <Container className="relative grid items-center gap-16 pt-14 pb-24 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-24 lg:pb-32">
        <div>
          <p className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground shadow-xs">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            for students &amp; early-career developers
          </p>
          <h1
            id="hero-title"
            className="mt-6 font-display text-[2.75rem] leading-[1.02] font-semibold tracking-tight text-balance sm:text-6xl lg:text-[4.25rem]"
          >
            Find the teammates your side project is missing
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
            Post an idea with the roles you need, team up with developers who have the skills you lack, and build it
            together in a shared space until it ships.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link to="/app/ideas/new">
                Post an idea
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/explore">Find a team</Link>
            </Button>
          </div>
          <p className="mt-6 font-mono text-xs text-muted-foreground">
            free · no payments · your full plan stays private to your team
          </p>
        </div>

        <div className="relative mx-auto mb-16 w-full max-w-md lg:mr-0 lg:mb-0">
          <IdeaCard
            idea={heroIdea}
            now={PREVIEW_NOW}
            className="shadow-lg"
            action={
              <Button asChild size="sm">
                <Link to="/signup">Apply</Link>
              </Button>
            }
          />
          <ApplicationToast />
        </div>
      </Container>
    </section>
  )
}
