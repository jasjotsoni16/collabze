import { Link } from 'react-router'
import { Lightbulb, Plus } from 'lucide-react'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { useMyIdeas } from '@/features/ideas/api'
import { IdeaCard } from '@/features/ideas/components/idea-card'
import { IDEA_LIMITS, isClosed } from '@/features/ideas/types'
import { useDocumentTitle } from '@/lib/use-document-title'

/** Every idea you posted, live and closed, newest first. */
export default function MyIdeasPage() {
  useDocumentTitle('My ideas')
  const ideas = useMyIdeas()
  const live = ideas.data?.filter((idea) => !isClosed(idea.status)).length ?? 0
  const atLimit = live >= IDEA_LIMITS.maxActive

  return (
    <div className="@container">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">My ideas</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {ideas.data
              ? `${live} of ${IDEA_LIMITS.maxActive} live ideas. Closed ideas stay here and can be reopened.`
              : 'Ideas you have posted.'}
          </p>
        </div>
        {atLimit ? null : (
          <Button asChild>
            <Link to="/app/ideas/new">
              <Plus data-icon="inline-start" strokeWidth={1.75} />
              Post an idea
            </Link>
          </Button>
        )}
      </header>

      <div className="mt-8">
        {ideas.isPending ? (
          <ListSkeleton rows={2} />
        ) : ideas.isError ? (
          <ErrorState message={toApiError(ideas.error).message} onRetry={() => void ideas.refetch()} />
        ) : ideas.data.length === 0 ? (
          <EmptyState
            icon={Lightbulb}
            title="You have not posted an idea yet"
            description="Describe what you want to build and the roles you need. People with those skills will find it on Explore."
            action={
              <Button asChild size="sm">
                <Link to="/app/ideas/new">Post an idea</Link>
              </Button>
            }
          />
        ) : (
          <ul className="grid gap-4 @2xl:grid-cols-2">
            {ideas.data.map((idea) => (
              <li key={idea.id} className="flex">
                <IdeaCard idea={idea} href={`/ideas/${idea.id}`} headingLevel="h2" className="w-full" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
