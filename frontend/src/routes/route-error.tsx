import { Link, isRouteErrorResponse, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'

/** Last-resort screen when rendering a route throws. Shows nothing internal to the user. */
export function RouteError() {
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : null

  if (import.meta.env.DEV) console.error(error)

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6">
      <p className="font-mono text-sm text-muted-foreground">{status ? `error ${status}` : 'unexpected error'}</p>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">Something broke on this page</h1>
      <p className="mt-4 text-base text-muted-foreground">
        Reload to try again. If it keeps happening, go back to the home page.
      </p>
      <div className="mt-8 flex gap-3">
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <Button asChild variant="outline">
          <Link to="/">Home</Link>
        </Button>
      </div>
    </div>
  )
}
