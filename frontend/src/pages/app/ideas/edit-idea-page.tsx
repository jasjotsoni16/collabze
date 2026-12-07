import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { FileSearch, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { ideaKeys, ideasApi, useIdea } from '@/features/ideas/api'
import { IdeaForm } from '@/features/ideas/components/idea-form'
import { localUtcOffset } from '@/features/ideas/format'
import { ideaToValues, toIdeaInput } from '@/features/ideas/schemas'
import { isClosed, type IdeaDetail } from '@/features/ideas/types'
import { useSkills } from '@/features/skills/api'
import { useDocumentTitle } from '@/lib/use-document-title'
import { IdeaFormSkeleton } from './new-idea-page'

/**
 * Edit an idea you own. The form keeps the version it was opened with; if someone saved in between
 * (another tab), the server answers 409 and the owner chooses to load the latest version.
 */
export default function EditIdeaPage() {
  useDocumentTitle('Edit idea')
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const skills = useSkills()
  const idea = useIdea(id)
  // Frozen when the form opens, so a background refetch never swaps values under the cursor.
  const [base, setBase] = useState<IdeaDetail | null>(null)
  const [now] = useState(() => new Date())
  if (base === null && idea.data) setBase(idea.data)

  const header = (
    <header>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Edit idea</h1>
      {base ? <p className="mt-1.5 text-sm text-muted-foreground">{base.title}</p> : null}
    </header>
  )
  const backToIdea = (
    <Button asChild variant="outline" size="sm">
      <Link to={`/ideas/${id}`}>Back to the idea</Link>
    </Button>
  )

  if (idea.isError || skills.isError) {
    const error = toApiError(idea.error ?? skills.error)
    if (error.status === 404 || error.status === 400) {
      return (
        <EmptyState
          icon={FileSearch}
          title="This idea does not exist"
          description="The link may be wrong, or the idea was removed."
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/app/ideas">My ideas</Link>
            </Button>
          }
        />
      )
    }
    return <ErrorState message={error.message} onRetry={() => void Promise.all([idea.refetch(), skills.refetch()])} />
  }
  if (!base || !skills.data) {
    return (
      <>
        {header}
        <IdeaFormSkeleton />
      </>
    )
  }
  if (!base.viewer.isOwner) {
    return (
      <EmptyState
        icon={Lock}
        title="Only the owner can edit this idea"
        description="You can still read it and its roles."
        action={backToIdea}
      />
    )
  }
  if (isClosed(base.status)) {
    return (
      <EmptyState
        icon={Lock}
        title="This idea is closed"
        description="Reopen it from its page to make changes."
        action={backToIdea}
      />
    )
  }

  const loadLatest = async () => {
    const latest = await queryClient.fetchQuery({ queryKey: ideaKeys.detail(id), queryFn: () => ideasApi.detail(id), staleTime: 0 })
    setBase(latest)
  }

  return (
    <>
      {header}
      <div className="mt-8">
        <IdeaForm
          // A new base (after "load the latest version") starts a fresh form.
          key={base.version}
          skills={skills.data}
          defaultValues={ideaToValues(base, localUtcOffset(now))}
          submitLabel="Save changes"
          onCancel={() => navigate(`/ideas/${id}`)}
          onSubmit={async (values) => {
            const saved = await ideasApi.update(id, toIdeaInput(values, base.version))
            queryClient.setQueryData(ideaKeys.detail(saved.id), saved)
            void queryClient.invalidateQueries({ queryKey: ideaKeys.all, refetchType: 'none' })
            toast.success('Changes saved.')
            navigate(`/ideas/${saved.id}`)
          }}
          describeError={(error) =>
            error.code === 'stale_version' ? (
              <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
                This idea changed since you opened it (maybe in another tab).
                <Button type="button" variant="outline" size="xs" onClick={() => void loadLatest()}>
                  Load the latest version
                </Button>
              </span>
            ) : null
          }
        />
      </div>
    </>
  )
}
