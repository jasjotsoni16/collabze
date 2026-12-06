import { Badge } from '@/components/ui/badge'
import { Marquee } from '@/components/ui/marquee'
import { marqueeSkills } from './landing-content'

export function SkillMarquee() {
  return (
    <section aria-label="Skills people bring to Collabze" className="border-y border-border bg-card py-6">
      <p className="mb-3 text-center font-mono text-xs text-muted-foreground">teammates who know</p>
      <div className="relative [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        <Marquee pauseOnHover repeat={2} className="[--duration:70s] [--gap:0.625rem]" aria-hidden="true">
          {marqueeSkills.map((skill) => (
            <Badge key={skill} variant="skill" className="h-7 px-2.5 text-xs">
              {skill}
            </Badge>
          ))}
        </Marquee>
        <p className="sr-only">{marqueeSkills.join(', ')}</p>
      </div>
    </section>
  )
}
