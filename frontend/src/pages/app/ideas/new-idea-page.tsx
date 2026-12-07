import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { ErrorState } from '@/components/common/states'
import { Skeleton } from '@/components/ui/skeleton'
import { ideaKeys, ideasApi } from '@/features/ideas/api'
import { IdeaForm } from '@/features/ideas/components/idea-form'
import { localUtcOffset } from '@/features/ideas/format'
import { newIdeaValues, toIdeaInput } from '@/features/ideas/schemas'
import { IDEA_LIMITS } from '@/features/ideas/types'
import { useMyProfile } from '@/features/profile/api'
import { useSkills } from '@/features/skills/api'
import { useDocumentTitle } from '@/lib/use-document-title'

export function IdeaFormSkeleton() {
  return (
    <div className="mt-8 space-y-4" aria-busy="true" aria-label="Loading form">
      <Skeleton className="h-9 w-full max-w-xl" />
      <Skeleton className="h-24 w-full max-w-xl" />
      <Skeleton className="h-16 w-full max-w-xl" />
      <Skeleton className="h-40 w-full max-w-xl" />
    </div>
  )
}

/** Post an idea. The skills you bring start as your three strongest profile skills. */
export default function NewIdeaPage() {
  useDocumentTitle('Post an idea')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const skills = useSkills()
  const profile = useMyProfile()
  const [now] = useState(() => new Date())

  const header = (
    <header>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Post an idea</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
        Say what you want to build, what you bring and who you need. Clear roles and an honest commitment get
        better applications.
      </p>
    </header>
  )

  if (skills.isPending || profile.isPending) {
    return (
      <>
        {header}
        <IdeaFormSkeleton />
      </>
    )
  }
  if (skills.isError) {
    return (
      <>
        {header}
        <ErrorState className="mt-8" message={toApiError(skills.error).message} onRetry={() => void skills.refetch()} />
      </>
    )
  }

  const strongest = profile.data?.skills.slice(0, 3).map((skill) => skill.id) ?? []
  return (
    <>
      {header}
      <div className="mt-8">
        <IdeaForm
          skills={skills.data}
          defaultValues={newIdeaValues(strongest, localUtcOffset(now))}
          submitLabel="Post idea"
          onCancel={() => navigate(-1)}
          onSubmit={async (values) => {
            const created = await ideasApi.create(toIdeaInput(values))
            queryClient.setQueryData(ideaKeys.detail(created.id), created)
            void queryClient.invalidateQueries({ queryKey: ideaKeys.all, refetchType: 'none' })
            toast.success('Idea posted. It is on Explore now.')
            navigate(`/ideas/${created.id}`)
          }}
          describeError={(error) =>
            error.code === 'too_many_ideas' ? (
              <>
                You already have {IDEA_LIMITS.maxActive} live ideas. Close one in{' '}
                <Link to="/app/ideas" className="font-medium underline underline-offset-4">
                  My ideas
                </Link>{' '}
                to post another.
              </>
            ) : null
          }
        />
      </div>
    </>
  )
}
