import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { UserX } from 'lucide-react'
import { toApiError } from '@/api/problem'
import { EmptyState, ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentUser } from '@/features/auth/use-session'
import { MemberSafetyMenu } from '@/features/safety/components/member-safety-menu'
import { useProfile } from '@/features/profile/api'
import { ProfileView } from '@/features/profile/components/profile-view'

function ProfileSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading profile">
      <div className="flex flex-col gap-5 sm:flex-row">
        <Skeleton className="size-20 rounded-full" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="mt-5 h-3 w-full max-w-xl" />
          <Skeleton className="h-3 w-4/5 max-w-lg" />
        </div>
      </div>
      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_17rem]">
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    </div>
  )
}

export default function ProfilePage() {
  const { username = '' } = useParams()
  const me = useCurrentUser()
  const profile = useProfile(username)

  useEffect(() => {
    if (profile.data) document.title = `${profile.data.displayName} (@${profile.data.username}) · Collabze`
  }, [profile.data])

  if (profile.isPending) return <ProfileSkeleton />

  if (profile.isError) {
    const error = toApiError(profile.error)
    if (error.status === 404) {
      return (
        <EmptyState
          icon={UserX}
          title={`No member called @${username}`}
          description="The username may be misspelt, or the account was never confirmed."
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/app">Back to dashboard</Link>
            </Button>
          }
        />
      )
    }
    return <ErrorState message={error.message} onRetry={() => void profile.refetch()} />
  }

  const isOwn = profile.data.id === me.id
  return (
    <ProfileView
      profile={profile.data}
      isOwn={isOwn}
      actions={isOwn ? undefined : <MemberSafetyMenu person={profile.data} />}
    />
  )
}
