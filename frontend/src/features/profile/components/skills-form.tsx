import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormAlert } from '@/components/common/form-alert'
import { ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toApiError } from '@/api/problem'
import { useSkills } from '@/features/skills/api'
import { SkillPicker } from '@/features/skills/components/skill-picker'
import type { SkillChoice } from '@/features/skills/types'
import { profileApi, profileKeys } from '../api'
import type { Profile } from '../types'

interface SkillsFormProps {
  /** Skills already on the profile. */
  initial: SkillChoice[]
  submitLabel: string
  onSaved: (profile: Profile) => void
  /** Onboarding asks for at least one skill; settings lets you clear the list. */
  requireOne?: boolean
  submitSize?: 'default' | 'lg'
}

export function SkillsForm({ initial, submitLabel, onSaved, requireOne = false, submitSize = 'default' }: SkillsFormProps) {
  const queryClient = useQueryClient()
  const skills = useSkills()
  const [value, setValue] = useState<SkillChoice[]>(initial)
  const [error, setError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: profileApi.replaceSkills,
    onSuccess: (saved) => {
      queryClient.setQueryData(profileKeys.mine(), saved)
      queryClient.setQueryData(profileKeys.byUsername(saved.username), saved)
      onSaved(saved)
    },
    onError: (failure) => setError(toApiError(failure).fieldError('skills') ?? toApiError(failure).message),
  })

  if (skills.isPending) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading skills">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    )
  }
  if (skills.isError) {
    return <ErrorState message={toApiError(skills.error).message} onRetry={() => void skills.refetch()} />
  }

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        setError(null)
        if (requireOne && value.length === 0) {
          setError('Pick at least one skill so teams can find you.')
          return
        }
        save.mutate(value)
      }}
    >
      {error ? <FormAlert id="skills-error">{error}</FormAlert> : null}
      <SkillPicker
        skills={skills.data}
        value={value}
        onChange={(next) => {
          setValue(next)
          if (error && next.length > 0) setError(null)
        }}
        invalid={!!error}
        describedBy={error ? 'skills-error' : undefined}
      />
      <Button
        type="submit"
        size={submitSize}
        className={submitSize === 'lg' ? 'w-full' : 'w-full sm:w-auto'}
        disabled={save.isPending}
      >
        {save.isPending ? 'Saving…' : submitLabel}
      </Button>
    </form>
  )
}
