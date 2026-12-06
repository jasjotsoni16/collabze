import { Link } from 'react-router'
import { cn } from '@/lib/utils'

/** Two offset squares: one outlined (you), one solid (the teammate who fills the gap). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('size-6', className)}>
      <rect x="2.75" y="2.75" width="12.5" height="12.5" rx="3" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <rect x="8.75" y="8.75" width="12.5" height="12.5" rx="3" className="fill-primary" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn(
        'inline-flex items-center gap-2 rounded-md font-display text-lg font-semibold tracking-tight text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none',
        className,
      )}
    >
      <LogoMark />
      collabze
    </Link>
  )
}
