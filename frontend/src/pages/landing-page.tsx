import { useEffect } from 'react'
import { Faq } from '@/components/marketing/faq'
import { FeatureBento } from '@/components/marketing/feature-bento'
import { FinalCta } from '@/components/marketing/final-cta'
import { Hero } from '@/components/marketing/hero'
import { HowItWorks } from '@/components/marketing/how-it-works'
import { ShowcasePreview } from '@/components/marketing/showcase-preview'
import { SkillMarquee } from '@/components/marketing/skill-marquee'
import { WhyTeamsFinish } from '@/components/marketing/why-teams-finish'

export default function LandingPage() {
  useEffect(() => {
    document.title = 'Collabze · Find the teammates your side project is missing'
  }, [])

  return (
    <>
      <Hero />
      <SkillMarquee />
      <HowItWorks />
      <FeatureBento />
      <WhyTeamsFinish />
      <ShowcasePreview />
      <Faq />
      <FinalCta />
    </>
  )
}
