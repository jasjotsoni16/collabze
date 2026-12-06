import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { Container } from '@/components/layout/container'
import { Button } from '@/components/ui/button'

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="pb-24 sm:pb-28">
      <Container>
        <div className="relative overflow-hidden rounded-2xl bg-foreground px-6 py-14 text-background sm:px-12 sm:py-16">
          <div
            aria-hidden="true"
            className="bg-dot-grid absolute inset-0 opacity-[0.12] [mask-image:linear-gradient(to_left,black,transparent_70%)]"
          />
          <div className="relative max-w-2xl">
            <h2 id="cta-title" className="font-display text-3xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-4xl">
              Your idea needs a backend developer. Someone out there needs a project.
            </h2>
            <p className="mt-4 text-base text-background/70">Post it in five minutes. It’s free.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/signup">
                  Get started
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="text-background hover:bg-background/10 hover:text-background"
              >
                <a href="#how-it-works">See how it works</a>
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
