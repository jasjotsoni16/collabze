import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { Container } from '@/components/layout/container'
import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = 'Page not found · Collabze'
  }, [])

  return (
    <Container className="flex flex-col items-start py-28 sm:py-36">
      <p className="font-mono text-sm text-muted-foreground">404 · {pathname}</p>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-5xl">This page doesn’t exist</h1>
      <p className="mt-4 max-w-md text-base text-muted-foreground">
        The link may be broken, or the page may have moved. If you followed a link to an idea, it may have been closed
        by its owner.
      </p>
      <Button asChild className="mt-8">
        <Link to="/">Back to home</Link>
      </Button>
    </Container>
  )
}
