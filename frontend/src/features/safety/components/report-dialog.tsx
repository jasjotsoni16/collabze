import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { applyServerErrors } from '@/lib/forms'
import { cn } from '@/lib/utils'
import { safetyApi } from '../api'
import { NOTE_MAX, REPORT_REASONS, type ReportTarget } from '../types'

const reportSchema = z
  .object({
    reason: z.enum(['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'SCAM', 'OTHER'], { message: 'Pick a reason.' }),
    details: z.string().max(NOTE_MAX, `Use at most ${NOTE_MAX.toLocaleString('en')} characters.`),
  })
  .refine((values) => values.reason !== 'OTHER' || values.details.trim().length > 0, {
    path: ['details'],
    message: 'Tell us what is wrong.',
  })
type ReportValues = z.input<typeof reportSchema>

/** Report an idea, a person or a message. Reports are private: nobody is told who reported them. */
export function ReportDialog({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  return <ReportDialogBody key={target ? `${target.type}-${target.id}` : 'closed'} target={target} onClose={onClose} />
}

function ReportDialogBody({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<ReportValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reason: undefined, details: '' },
  })
  const { errors, isSubmitting } = form.formState
  const reason = useWatch({ control: form.control, name: 'reason' })

  const submit = form.handleSubmit(async (values) => {
    if (!target) return
    setFormError(null)
    try {
      await safetyApi.report({
        targetType: target.type,
        targetId: target.id,
        reason: values.reason,
        details: values.details.trim() || null,
      })
      toast.success('Thanks. Your report was sent for review.')
      onClose()
    } catch (error) {
      const unhandled = applyServerErrors(error, form.setError, ['reason', 'details'])
      if (unhandled) setFormError(unhandled.message)
    }
  })

  return (
    <Dialog open={target !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Report {target?.label}</DialogTitle>
          <DialogDescription>Reports are private. Nobody is told who sent one.</DialogDescription>
        </DialogHeader>
        <form id="report-form" noValidate onSubmit={submit}>
          <FieldGroup>
            {formError ? <FormAlert>{formError}</FormAlert> : null}
            <fieldset
              aria-describedby={errors.reason ? 'report-reason-error' : undefined}
              aria-invalid={!!errors.reason}
              className="space-y-2"
            >
              <legend className="mb-2 text-sm font-medium">What is wrong?</legend>
              {REPORT_REASONS.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors hover:bg-accent/60',
                    reason === option.value && 'border-ring/60 bg-accent/60',
                  )}
                >
                  <input
                    type="radio"
                    value={option.value}
                    className="mt-1 accent-primary"
                    {...form.register('reason')}
                  />
                  <span>
                    <span className="block text-sm font-medium">{option.label}</span>
                    <span className="block text-xs text-muted-foreground">{option.hint}</span>
                  </span>
                </label>
              ))}
              <FieldError id="report-reason-error" errors={[errors.reason]} />
            </fieldset>
            <Field data-invalid={!!errors.details}>
              <FieldLabel htmlFor="report-details">Note {reason === 'OTHER' ? '' : '(optional)'}</FieldLabel>
              <Textarea
                id="report-details"
                rows={3}
                placeholder="Anything that helps us understand, such as links or dates."
                aria-invalid={!!errors.details}
                aria-describedby={errors.details ? 'report-details-error' : undefined}
                {...form.register('details')}
              />
              <FieldError id="report-details-error" errors={[errors.details]} />
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="report-form" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Send report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
