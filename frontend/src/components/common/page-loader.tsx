import { LogoMark } from './logo'

/** Shown for the moment it takes to restore a session on page load. */
export function PageLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status">
      <LogoMark className="size-8 animate-pulse motion-reduce:animate-none" />
      <span className="sr-only">Loading Collabze</span>
    </div>
  )
}
