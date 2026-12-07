import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'
import { toApiError } from '@/api/problem'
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
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import type { TeamMember } from '@/features/teams/types'
import { applyServerErrors } from '@/lib/forms'
import { putTask, taskKeys, tasksApi } from '../api'
import { DESCRIPTION_MAX, STATUS_LABELS, TASK_STATUSES, TITLE_MAX, type Task, type TaskStatus } from '../types'

const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Give the task a title.')
    .max(TITLE_MAX, `Use at most ${TITLE_MAX} characters.`),
  description: z.string().max(DESCRIPTION_MAX, `Use at most ${DESCRIPTION_MAX.toLocaleString('en')} characters.`),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']),
  assigneeId: z.string(),
  dueDate: z.string(),
})
type TaskValues = z.infer<typeof taskSchema>

const toValues = (task: Task | null, status: TaskStatus): TaskValues => ({
  title: task?.title ?? '',
  description: task?.description ?? '',
  status: task?.status ?? status,
  assigneeId: task?.assignee?.id ?? '',
  dueDate: task?.dueDate ?? '',
})

export type TaskDialogState = { mode: 'create'; status: TaskStatus } | { mode: 'edit'; taskId: string } | null

interface TaskDialogProps {
  teamId: string
  members: TeamMember[]
  state: TaskDialogState
  /** The live copy of the task being edited (from the board cache), so a 409 can offer the latest. */
  task: Task | null
  canDelete: boolean
  onDelete: (task: Task) => void
  onClose: () => void
}

/** Add or edit a task. Edits carry the version they started from; if someone saved first, nothing is lost. */
export function TaskDialog(props: TaskDialogProps) {
  // Remount per task so the form starts from that task and its version.
  const key = props.state === null ? 'closed' : props.state.mode === 'create' ? `new-${props.state.status}` : props.state.taskId
  return <TaskDialogBody key={key} {...props} />
}

function TaskDialogBody({ teamId, members, state, task, canDelete, onDelete, onClose }: TaskDialogProps) {
  const queryClient = useQueryClient()
  const editing = state?.mode === 'edit'
  const [baseVersion, setBaseVersion] = useState(task?.version ?? 0)
  const [formError, setFormError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)
  const form = useForm<TaskValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: toValues(editing ? task : null, state?.mode === 'create' ? state.status : 'TODO'),
    mode: 'onTouched',
  })
  const { errors, isSubmitting } = form.formState
  const description = useWatch({ control: form.control, name: 'description' })
  const open = state !== null && (!editing || task !== null)

  const submit = form.handleSubmit(async (values) => {
    setFormError(null)
    const input = {
      title: values.title.trim(),
      description: values.description.trim() || null,
      status: values.status,
      assigneeId: values.assigneeId || null,
      dueDate: values.dueDate || null,
    }
    try {
      const saved =
        editing && task
          ? await tasksApi.update(teamId, task.id, baseVersion, input)
          : await tasksApi.create(teamId, input)
      putTask(queryClient, saved)
      toast.success(editing ? `Saved #${saved.number}.` : `Added #${saved.number}.`)
      onClose()
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.status === 409 && editing) {
        setStale(true)
        void queryClient.invalidateQueries({ queryKey: taskKeys.board(teamId) })
        return
      }
      const unhandled = applyServerErrors(error, form.setError, ['title', 'description', 'assigneeId', 'dueDate'])
      if (unhandled) setFormError(unhandled.message)
    }
  })

  const loadLatest = () => {
    if (!task) return
    form.reset(toValues(task, task.status))
    setBaseVersion(task.version)
    setStale(false)
  }

  const field = (name: string) => `task-${name}`
  const describedBy = (name: keyof TaskValues) => (errors[name] ? `${field(name)}-error` : undefined)

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing && task ? `Edit #${task.number}` : 'New task'}</DialogTitle>
          <DialogDescription>
            {editing ? 'Changes show up for the whole team right away.' : 'It goes to the bottom of its column.'}
          </DialogDescription>
        </DialogHeader>
        <form id="task-form" noValidate onSubmit={submit}>
          <FieldGroup>
            {stale && task ? (
              <FormAlert title="Someone else saved this task first">
                <p>
                  Nothing was overwritten. Load their version of #{task.number}, then make your change again (copy
                  any text you want to keep first).
                </p>
                <Button type="button" size="sm" variant="outline" className="mt-2" onClick={loadLatest}>
                  Load latest version
                </Button>
              </FormAlert>
            ) : null}
            {formError ? <FormAlert>{formError}</FormAlert> : null}
            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor={field('title')}>Title</FieldLabel>
              <Input
                id={field('title')}
                autoComplete="off"
                placeholder="Set up the database schema"
                aria-invalid={!!errors.title}
                aria-describedby={describedBy('title')}
                {...form.register('title')}
              />
              <FieldError id={`${field('title')}-error`} errors={[errors.title]} />
            </Field>
            <Field data-invalid={!!errors.description}>
              <div className="flex items-baseline justify-between gap-3">
                <FieldLabel htmlFor={field('description')}>Details (optional)</FieldLabel>
                {description.length > DESCRIPTION_MAX - 500 ? (
                  <span className="font-mono text-xs text-muted-foreground">
                    {description.length}/{DESCRIPTION_MAX}
                  </span>
                ) : null}
              </div>
              <Textarea
                id={field('description')}
                rows={4}
                placeholder="What done looks like, links, open questions."
                aria-invalid={!!errors.description}
                aria-describedby={describedBy('description')}
                {...form.register('description')}
              />
              <FieldError id={`${field('description')}-error`} errors={[errors.description]} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor={field('status')}>Column</FieldLabel>
                <NativeSelect id={field('status')} className="w-full" {...form.register('status')}>
                  {TASK_STATUSES.map((status) => (
                    <NativeSelectOption key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field data-invalid={!!errors.assigneeId}>
                <FieldLabel htmlFor={field('assigneeId')}>Assignee</FieldLabel>
                <NativeSelect
                  id={field('assigneeId')}
                  className="w-full"
                  aria-invalid={!!errors.assigneeId}
                  aria-describedby={describedBy('assigneeId')}
                  {...form.register('assigneeId')}
                >
                  <NativeSelectOption value="">Unassigned</NativeSelectOption>
                  {members.map((member) => (
                    <NativeSelectOption key={member.userId} value={member.userId}>
                      {member.displayName}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <FieldError id={`${field('assigneeId')}-error`} errors={[errors.assigneeId]} />
              </Field>
              <Field data-invalid={!!errors.dueDate}>
                <FieldLabel htmlFor={field('dueDate')}>Due (optional)</FieldLabel>
                <Input
                  id={field('dueDate')}
                  type="date"
                  aria-invalid={!!errors.dueDate}
                  aria-describedby={describedBy('dueDate')}
                  {...form.register('dueDate')}
                />
                <FieldError id={`${field('dueDate')}-error`} errors={[errors.dueDate]} />
              </Field>
            </div>
          </FieldGroup>
        </form>
        <DialogFooter className="gap-2 sm:justify-between">
          {editing && task && canDelete ? (
            <Button type="button" variant="ghost" className="text-destructive" onClick={() => onDelete(task)}>
              <Trash2 strokeWidth={1.75} aria-hidden="true" />
              Delete
            </Button>
          ) : (
            <span aria-hidden="true" />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form="task-form" disabled={isSubmitting || stale}>
              {isSubmitting ? 'Saving…' : editing ? 'Save task' : 'Add task'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
