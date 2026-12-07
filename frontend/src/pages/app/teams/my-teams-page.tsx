import { Link } from 'react-router'
import { ChevronRight, Users } from 'lucide-react'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IdeaStatusBadge } from '@/features/ideas/components/idea-status-badge'
import { useChatUnread } from '@/features/chat/api'
import { UnreadMessages } from '@/features/chat/components/unread-messages'
import { useMyTeams } from '@/features/teams/api'
import { useDocumentTitle } from '@/lib/use-document-title'

/** The teams I am on: ideas I own with a team, and ideas I joined. */
export default function MyTeamsPage() {
  useDocumentTitle('My teams')
  const teams = useMyTeams()
  const unread = useChatUnread()

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-tight">My teams</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        A team starts when an owner accepts the first application.
      </p>
      <div className="mt-8">
        {teams.isPending ? (
          <ListSkeleton rows={2} />
        ) : teams.isError ? (
          <ErrorState message={toApiError(teams.error).message} onRetry={() => void teams.refetch()} />
        ) : teams.data.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No teams yet"
            description="Apply for a role on an idea you like, or accept someone onto yours."
            action={
              <Button asChild size="sm">
                <Link to="/explore">Explore ideas</Link>
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card shadow-xs">
            {teams.data.map((team) => (
              <li key={team.id}>
                <Link
                  to={`/app/teams/${team.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium">{team.name}</span>
                      <IdeaStatusBadge status={team.ideaStatus} />
                      {team.teamRole === 'OWNER' ? <Badge variant="outline">Owner</Badge> : null}
                    </div>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      {team.roleTitle} · {team.memberCount} {team.memberCount === 1 ? 'member' : 'members'}
                    </p>
                  </div>
                  <UnreadMessages count={unread.data?.get(team.id)} />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
