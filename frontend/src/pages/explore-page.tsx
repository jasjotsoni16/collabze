import { useCallback, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Lightbulb, Plus, SearchX } from 'lucide-react'
import { toApiError } from '@/api/problem'
import { Pagination } from '@/components/common/pagination'
import { EmptyState, ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useIdeaSearch } from '@/features/ideas/api'
import { ExploreFilters } from '@/features/ideas/components/explore-filters'
import { IdeaCard } from '@/features/ideas/components/idea-card'
import { EMPTY_FILTERS, filtersToParams, hasActiveFilters, parseFilters } from '@/features/ideas/filters'
import type { IdeaFilters } from '@/features/ideas/types'
import { useSkills } from '@/features/skills/api'
import { useDocumentTitle } from '@/lib/use-document-title'
import { cn } from '@/lib/utils'

const GRID = 'grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3'

function ResultsSkeleton() {
  return (
    <div className={GRID} aria-busy="true" aria-label="Loading ideas">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="rounded-xl border border-border bg-card p-5">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="mt-4 h-5 w-4/5" />
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-3/5" />
          <div className="mt-5 flex items-center gap-2.5">
            <Skeleton className="size-6 rounded-full" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="mt-6 h-16 w-full" />
        </div>
      ))}
    </div>
  )
}

/** Public: recruiting ideas, newest first, with search and filters kept in the URL. */
export default function ExplorePage() {
  useDocumentTitle('Explore ideas')
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(searchParams), [searchParams])
  const skills = useSkills()
  const results = useIdeaSearch(filters)

  const setFilters = useCallback(
    (next: IdeaFilters) => setSearchParams(filtersToParams(next), { replace: true }),
    [setSearchParams],
  )
  const hrefFor = (page: number) => {
    const query = filtersToParams({ ...filters, page }).toString()
    return query ? `/explore?${query}` : '/explore'
  }

  return (
    <div className="@container">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Explore ideas</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Projects looking for teammates. Find a role that fits your skills and your week.
          </p>
        </div>
        <Button asChild>
          <Link to="/app/ideas/new">
            <Plus data-icon="inline-start" strokeWidth={1.75} />
            Post an idea
          </Link>
        </Button>
      </header>

      <div className="mt-8">
        <ExploreFilters filters={filters} skills={skills.data} onChange={setFilters} />
      </div>

      <section aria-labelledby="results-title" className="mt-6">
        <h2 id="results-title" className="sr-only">
          Results
        </h2>
        {results.isPending ? (
          <ResultsSkeleton />
        ) : results.isError ? (
          <ErrorState
            title="Could not load ideas"
            message={toApiError(results.error).message}
            onRetry={() => void results.refetch()}
          />
        ) : results.data.totalItems === 0 ? (
          hasActiveFilters(filters) ? (
            <EmptyState
              icon={SearchX}
              title="No ideas match these filters"
              description="Try fewer skills, another stage or more hours, or search for a different word."
              action={
                <Button variant="outline" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Lightbulb}
              title="No ideas are recruiting right now"
              description="Be the first: post what you want to build and the roles you need."
              action={
                <Button asChild size="sm">
                  <Link to="/app/ideas/new">Post an idea</Link>
                </Button>
              }
            />
          )
        ) : results.data.items.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="This page is empty"
            description="There are fewer results than that. Go back to the first page."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to={hrefFor(0)}>First page</Link>
              </Button>
            }
          />
        ) : (
          <>
            <p className="mb-3 font-mono text-xs text-muted-foreground" aria-live="polite">
              {results.data.totalItems === 1 ? '1 idea' : `${results.data.totalItems} ideas`}
            </p>
            <ul className={cn(GRID, 'transition-opacity', results.isPlaceholderData && 'opacity-60')}>
              {results.data.items.map((idea) => (
                <li key={idea.id} className="flex">
                  <IdeaCard idea={idea} href={`/ideas/${idea.id}`} className="w-full" />
                </li>
              ))}
            </ul>
            <Pagination
              className="mt-8"
              page={results.data.page}
              totalPages={results.data.totalPages}
              hrefFor={hrefFor}
            />
          </>
        )}
      </section>
    </div>
  )
}
