import { Link } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PaginationProps {
  /** Zero-based. */
  page: number
  totalPages: number
  /** Link target for a zero-based page, so every page is a real, shareable URL. */
  hrefFor: (page: number) => string
  className?: string
}

/** Previous / "Page 2 of 5" / Next. Hidden when everything fits on one page. */
export function Pagination({ page, totalPages, hrefFor, className }: PaginationProps) {
  if (totalPages <= 1) return null
  const hasPrevious = page > 0
  const hasNext = page < totalPages - 1
  return (
    <nav aria-label="Pages" className={cn('flex items-center justify-between gap-3', className)}>
      {hasPrevious ? (
        <Button asChild variant="outline" size="sm">
          <Link to={hrefFor(page - 1)} rel="prev">
            <ChevronLeft data-icon="inline-start" strokeWidth={1.75} />
            Previous
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          <ChevronLeft data-icon="inline-start" strokeWidth={1.75} />
          Previous
        </Button>
      )}
      <p className="font-mono text-xs text-muted-foreground" aria-current="page">
        Page {page + 1} of {totalPages}
      </p>
      {hasNext ? (
        <Button asChild variant="outline" size="sm">
          <Link to={hrefFor(page + 1)} rel="next">
            Next
            <ChevronRight data-icon="inline-end" strokeWidth={1.75} />
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          Next
          <ChevronRight data-icon="inline-end" strokeWidth={1.75} />
        </Button>
      )}
    </nav>
  )
}
