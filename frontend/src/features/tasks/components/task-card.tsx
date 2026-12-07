import { forwardRef, type HTMLAttributes } from 'react'
import { CalendarDays, MoreHorizontal } from 'lucide-react'
import { UserAvatar } from '@/components/common/user-avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { dueLabel } from '../board'
import { STATUS_LABELS, TASK_STATUSES, type Task, type TaskStatus } from '../types'

interface TaskCardProps extends HTMLAttributes<HTMLDivElement> {
  task: Task
  now: Date
  /** Opens the edit dialog. */
  onOpen?: (task: Task) => void
  /** Moves to the top of another column (the menu way, for touch screens and keyboards). */
  onMoveTo?: (task: Task, status: TaskStatus) => void
  /** Rendered while dragging (the overlay copy). */
  lifted?: boolean
  /** The placeholder left behind while dragging. */
  ghost?: boolean
}

/** One card: number, title, due date and assignee. The whole card is the drag handle; the title opens it. */
export const TaskCard = forwardRef<HTMLDivElement, TaskCardProps>(function TaskCard(
  { task, now, onOpen, onMoveTo, lifted = false, ghost = false, className, ...rest },
  ref,
) {
  const due = task.dueDate && task.status !== 'DONE' ? dueLabel(task.dueDate, now) : null
  return (
    <div
      ref={ref}
      className={cn(
        'group relative rounded-lg border border-border bg-card p-3 shadow-xs transition-shadow',
        'touch-manipulation select-none',
        lifted && 'cursor-grabbing shadow-lg ring-2 ring-ring/40',
        ghost && 'opacity-40',
        className,
      )}
      {...rest}
    >
      <div className="flex items-start gap-2">
        <span className="mt-0.5 shrink-0 font-mono text-xs text-muted-foreground">#{task.number}</span>
        <button
          type="button"
          className={cn(
            'min-w-0 flex-1 text-left text-sm font-medium break-words text-foreground outline-none',
            'after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50',
            task.status === 'DONE' && 'text-muted-foreground line-through decoration-muted-foreground/60',
          )}
          onClick={() => onOpen?.(task)}
          // A press without movement is a click (the drag starts after 6 px). Enter and Space on the title open
          // the task; on the card itself they pick it up for a keyboard drag.
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
          }}
        >
          {task.title}
        </button>
        {onMoveTo ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative z-10 -mt-1 -mr-1 size-7 shrink-0 text-muted-foreground"
                aria-label={`Move #${task.number}`}
                onPointerDown={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                <MoreHorizontal strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Move to</DropdownMenuLabel>
              {TASK_STATUSES.filter((status) => status !== task.status).map((status) => (
                <DropdownMenuItem key={status} onSelect={() => onMoveTo(task, status)}>
                  {STATUS_LABELS[status]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      {due || task.assignee ? (
        <div className="mt-2.5 flex items-center justify-between gap-2 pl-7">
          {due ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 font-mono text-xs',
                due.overdue ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              <CalendarDays className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              {due.text}
            </span>
          ) : (
            <span />
          )}
          {task.assignee ? (
            <span className="flex min-w-0 items-center gap-1.5" title={`Assigned to ${task.assignee.displayName}`}>
              <span className="sr-only">Assigned to {task.assignee.displayName}</span>
              <UserAvatar name={task.assignee.displayName} src={task.assignee.avatarUrl} size="sm" />
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
})
