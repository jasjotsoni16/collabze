import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ImageUp, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, toApiError } from '@/api/problem'
import { FormAlert } from '@/components/common/form-alert'
import { UserAvatar } from '@/components/common/user-avatar'
import { Button } from '@/components/ui/button'
import { session } from '@/features/auth/session'
import type { UserAccount } from '@/features/auth/types'
import { AVATAR_TYPES, avatarFileProblem, centreSquareJpeg } from '@/lib/image'
import { profileApi, profileKeys } from '../api'

/**
 * Upload or remove the profile picture. The browser crops the centre square and shrinks it before upload,
 * so even a 12 MB phone photo travels as a few dozen kB.
 */
export function AvatarUpload({ user }: { user: UserAccount }) {
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const saved = (updated: UserAccount, message: string) => {
    session.updateUser(updated)
    void queryClient.invalidateQueries({ queryKey: profileKeys.all })
    toast.success(message)
  }

  const upload = useMutation({
    mutationFn: async (file: File) => profileApi.uploadAvatar(await centreSquareJpeg(file)),
    onSuccess: (updated) => saved(updated, 'Profile picture updated.'),
    onError: (failure) => {
      // API failures arrive as ApiError (the client normalises them); anything else came from decoding the file.
      if (failure instanceof ApiError) setError(failure.fieldError('avatar') ?? failure.message)
      else setError('We could not read this picture. Try another one.')
    },
  })

  const remove = useMutation({
    mutationFn: profileApi.removeAvatar,
    onSuccess: (updated) => saved(updated, 'Profile picture removed.'),
    onError: (failure) => setError(toApiError(failure).message),
  })

  const busy = upload.isPending || remove.isPending

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <div className="relative">
          <UserAvatar name={user.displayName} src={user.avatarUrl} size="xl" />
          {upload.isPending ? (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70">
              <Loader2 className="size-5 animate-spin text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            <ImageUp data-icon="inline-start" strokeWidth={1.75} />
            {upload.isPending ? 'Uploading…' : user.avatarUrl ? 'Change picture' : 'Upload picture'}
          </Button>
          {user.avatarUrl ? (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => remove.mutate()}>
              <Trash2 data-icon="inline-start" strokeWidth={1.75} />
              Remove
            </Button>
          ) : null}
        </div>
        <input
          ref={input}
          type="file"
          accept={AVATAR_TYPES.join(',')}
          className="sr-only"
          tabIndex={-1}
          aria-label="Profile picture"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = '' // let the same file be chosen again after an error
            if (!file) return
            const problem = avatarFileProblem(file)
            setError(problem)
            if (!problem) upload.mutate(file)
          }}
        />
      </div>
      {error ? (
        <FormAlert>{error}</FormAlert>
      ) : (
        <p className="text-xs text-muted-foreground">We crop the centre square. JPEG, PNG, WebP or GIF.</p>
      )}
    </div>
  )
}
