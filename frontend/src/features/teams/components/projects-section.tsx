import { Link } from 'react-router'
import { toApiError } from '@/api/problem'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { IdeaStatusBadge } from '@/features/ideas/components/idea-status-badge'
import { useProjects } from '../api'

/** Projects a member is on or shipped, on their public profile. Closed ideas are left out by the server. */
export function ProjectsSection({ username, isOwn }: { username: string; isOwn: boolean }) {
  const projects = useProjects(username)
  return (
    <section aria-labelledby="projects-title">
      <h2 id="projects-title" className="text-base font-semibold tracking-tight">
        Projects
      </h2>
      {projects.isPending ? (
        <Skeleton className="mt-4 h-16 rounded-xl" />
      ) : projects.isError ? (
        <p className="mt-3 text-sm text-muted-foreground">{toApiError(projects.error).message}</p>
      ) : projects.data.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">
          {isOwn ? (
            <>
              Teams you join or build show up here.{' '}
              <Link to="/explore" className="font-medium text-foreground underline underline-offset-4">
                Find a team
              </Link>
            </>
          ) : (
            'Not on a project yet.'
          )}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-xl border border-border bg-card shadow-xs">
          {projects.data.map((project) => (
            <li key={project.ideaId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0">
                <Link
                  to={`/ideas/${project.ideaId}`}
                  className="block truncate text-sm font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {project.title}
                </Link>
                <span className="font-mono text-xs text-muted-foreground">{project.roleTitle}</span>
              </div>
              <div className="flex items-center gap-2">
                {project.teamRole === 'OWNER' ? <Badge variant="outline">Owner</Badge> : null}
                <IdeaStatusBadge status={project.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
