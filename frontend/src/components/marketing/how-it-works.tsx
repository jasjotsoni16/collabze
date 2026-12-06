import { Container } from '@/components/layout/container'
import { SectionHeading } from './section-heading'
import { steps } from './landing-content'

/**
 * The core loop as one connected flow: a single rail runs through the step markers
 * (horizontal on large screens, vertical on small ones), so it reads as a sequence, not four cards.
 */
export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-20 py-24 sm:py-28">
      <Container>
        <SectionHeading
          id="how-title"
          eyebrow="how it works"
          title="From idea to shipped, with the right people"
          description="Collabze supports the whole loop, not just the introduction. Most side-project teams fall apart after they meet; this is built for what comes next."
        />

        <div className="relative mt-16">
          <div
            aria-hidden="true"
            className="absolute top-5 bottom-5 left-5 w-px bg-border lg:right-[12.5%] lg:bottom-auto lg:left-[12.5%] lg:h-px lg:w-auto"
          />
          <ol className="relative grid gap-10 lg:grid-cols-4 lg:gap-8">
          {steps.map((step, index) => (
            <li key={step.number} className="relative grid grid-cols-[2.5rem_1fr] gap-x-5 lg:block lg:text-center">
              <div
                className={
                  index === steps.length - 1
                    ? 'relative flex size-10 items-center justify-center rounded-full bg-primary font-mono text-xs text-primary-foreground shadow-sm lg:mx-auto'
                    : 'relative flex size-10 items-center justify-center rounded-full border border-border bg-card font-mono text-xs shadow-xs lg:mx-auto'
                }
              >
                {step.number}
              </div>
              <div className="lg:mt-6">
                <h3 className="font-display text-xl font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground lg:mx-auto lg:max-w-60">{step.body}</p>
                <code className="mt-4 inline-block rounded-md border border-border bg-card px-2 py-1 font-mono text-xs text-foreground/80">
                  {step.code}
                </code>
              </div>
            </li>
          ))}
          </ol>
        </div>
      </Container>
    </section>
  )
}
