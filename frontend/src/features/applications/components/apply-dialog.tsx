import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormAlert } from '@/components/common/form-alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import type { IdeaDetail } from '@/features/ideas/types'
import { applyServerErrors } from '@/lib/forms'
import { applicationKeys, applicationsApi } from '../api'
import { MESSAGE_MAX, MESSAGE_MIN } from '../types'

const applySchema = z.object({
  roleId: z.string().min(1, 'Choose a role.'),
  message: z
    .string()
    .trim()
    .min(MESSAGE_MIN, `Write at least ${MESSAGE_MIN} characters: what you would do and why you fit.`)
    .max(MESSAGE_MAX, `Use at most ${MESSAGE_MAX.toLocaleString('en')} characters.`),
})
type ApplyValues = z.infer<typeof applySchema>

interface ApplyDialogProps {
  idea: IdeaDetail
  /** The role whose Apply button was pressed; null closes the dialog. */
  roleId: string | null
  onClose: () => void
}

/** Apply to one role with a short note. The owner sees the note with your skills and availability. */
export function ApplyDialog({ idea, roleId, onClose }: ApplyDialogProps) {
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)
  const openRoles = idea.roles.filter((role) => role.filled < role.slots)
  const form = useForm<ApplyValues>({
    resolver: zodResolver(applySchema),
    values: { roleId: roleId ?? '', message: '' },
    resetOptions: { keepDirtyValues: true },
    mode: 'onTouched',
  })
  const { errors, isSubmitting } = form.formState
  const message = useWatch({ control: form.control, name: 'message' })

  const submit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      await applicationsApi.apply(idea.id, values.roleId, values.message.trim())
      await queryClient.invalidateQueries({ queryKey: applicationKeys.mine() })
      toast.success('Application sent. The owner will see it with your profile.')
      form.reset({ roleId: '', message: '' })
      onClose()
    } catch (error) {
      const apiError = applyServerErrors(error, form.setError, ['roleId', 'message'])
      if (apiError) setFormError(apiError.message)
    }
  })

  return (
    <Dialog open={roleId !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Apply to {idea.title}</DialogTitle>
          <DialogDescription>
            {idea.owner.displayName} will see your note, your skills and your availability.
          </DialogDescription>
        </DialogHeader>
        <form id="apply-form" noValidate onSubmit={submit}>
          <FieldGroup>
            {formError ? <FormAlert>{formError}</FormAlert> : null}
            <Field data-invalid={!!errors.roleId}>
              <FieldLabel htmlFor="apply-role">Role</FieldLabel>
              <NativeSelect
                id="apply-role"
                className="w-full"
                aria-invalid={!!errors.roleId}
                aria-describedby={errors.roleId ? 'apply-role-error' : undefined}
                {...form.register('roleId')}
              >
                {openRoles.map((role) => (
                  <NativeSelectOption key={role.id} value={role.id}>
                    {role.title}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldError id="apply-role-error" errors={[errors.roleId]} />
            </Field>
            <Field data-invalid={!!errors.message}>
              <div className="flex items-baseline justify-between gap-3">
                <FieldLabel htmlFor="apply-message">Note to the owner</FieldLabel>
                <span className="font-mono text-xs text-muted-foreground">
                  {message.length}/{MESSAGE_MAX}
                </span>
              </div>
              <Textarea
                id="apply-message"
                rows={5}
                placeholder="What you would work on, what you have built before, and when you are usually free."
                aria-invalid={!!errors.message}
                aria-describedby={errors.message ? 'apply-message-error' : 'apply-message-hint'}
                {...form.register('message')}
              />
              <FieldDescription id="apply-message-hint">
                Commitment: {idea.commitment.hoursPerWeek} h/week for {idea.commitment.durationWeeks} weeks.
              </FieldDescription>
              <FieldError id="apply-message-error" errors={[errors.message]} />
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="apply-form" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Send application'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
