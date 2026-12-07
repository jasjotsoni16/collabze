import { useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useQueryClient } from '@tanstack/react-query'
import { ListChecks, Plus, WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/problem'
import { ErrorState } from '@/components/common/states'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentUser } from '@/features/auth/use-session'
import { dropTask, putTask, taskKeys, tasksApi, useTaskBoard } from '@/features/tasks/api'
import { moveLocally, neighboursAt, toColumns, type Columns } from '@/features/tasks/board'
import { TaskCard } from '@/features/tasks/components/task-card'
import { TaskDialog, type TaskDialogState } from '@/features/tasks/components/task-dialog'
import { STATUS_LABELS, TASK_STATUSES, type Task, type TaskEvent, type TaskStatus } from '@/features/tasks/types'
import { useMinuteClock } from '@/lib/use-minute-clock'
import { cn } from '@/lib/utils'
import { useOnReconnect, useRealtime, useRealtimeStatus } from '@/realtime/hooks'
import { useTeamContext } from './team-context'

const columnId = (status: TaskStatus) => `column:${status}`
const statusOfColumn = (id: UniqueIdentifier) =>
  typeof id === 'string' && id.startsWith('column:') ? (id.slice('column:'.length) as TaskStatus) : null

/** The team's board: three columns, drag and drop (or the Move menu), live for every member. */
export default function TeamTasksPage() {
  const { team, now: fixedNow } = useTeamContext()
  const me = useCurrentUser()
  const queryClient = useQueryClient()
  const board = useTaskBoard(team.id)
  const status = useRealtimeStatus()
  const now = useMinuteClock(fixedNow)
  const [dialog, setDialog] = useState<TaskDialogState>(null)
  const [toDelete, setToDelete] = useState<Task | null>(null)
  const [mineOnly, setMineOnly] = useState(false)
  const [preview, setPreview] = useState<Task[] | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)

  const tasks = useMemo(() => board.data ?? [], [board.data])
  const shown = preview ?? tasks
  const visible = useMemo(
    () => (mineOnly ? shown.filter((task) => task.assignee?.id === me.id) : shown),
    [mineOnly, shown, me.id],
  )
  const columns = useMemo(() => toColumns(visible), [visible])
  const active = activeId ? (shown.find((task) => task.id === activeId) ?? null) : null
  const editing = dialog?.mode === 'edit' ? (tasks.find((task) => task.id === dialog.taskId) ?? null) : null
  const isOwner = team.viewer.isOwner

  useRealtime<TaskEvent>(`/topic/teams/${team.id}/tasks`, (event) => {
    if (event.type === 'deleted') dropTask(queryClient, team.id, event.taskId)
    else putTask(queryClient, event.task)
  })
  useOnReconnect(() => void queryClient.invalidateQueries({ queryKey: taskKeys.board(team.id) }))

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  /** Saves a move: optimistic, then the server's copy; a 409 refreshes the board. */
  const commitMove = async (task: Task, to: TaskStatus, index: number) => {
    const current = queryClient.getQueryData<Task[]>(taskKeys.board(team.id)) ?? []
    const { previousId, nextId } = neighboursAt(toColumns(current), task.id, to, index)
    await queryClient.cancelQueries({ queryKey: taskKeys.board(team.id) })
    queryClient.setQueryData<Task[]>(taskKeys.board(team.id), (data) => data && moveLocally(data, task.id, to, index))
    try {
      putTask(queryClient, await tasksApi.move(team.id, task.id, { version: task.version, status: to, previousId, nextId }))
    } catch (error) {
      const apiError = toApiError(error)
      toast.error(
        apiError.status === 409 ? `Someone changed #${task.number} meanwhile. The board now shows the latest.` : apiError.message,
      )
      void queryClient.invalidateQueries({ queryKey: taskKeys.board(team.id) })
    }
  }

  const findStatus = (id: UniqueIdentifier, list: Task[]) =>
    statusOfColumn(id) ?? list.find((task) => task.id === id)?.status ?? null

  const onDragStart = ({ active: dragged }: DragStartEvent) => {
    setActiveId(String(dragged.id))
    setPreview(tasks)
  }

  // Crossing into another column moves the card there in the preview, so the columns make room.
  const onDragOver = ({ active: dragged, over }: DragOverEvent) => {
    if (!over || !preview) return
    const from = findStatus(dragged.id, preview)
    const to = findStatus(over.id, preview)
    if (!from || !to || from === to) return
    const target = toColumns(preview)[to]
    const overIndex = target.findIndex((task) => task.id === over.id)
    setPreview(moveLocally(preview, String(dragged.id), to, overIndex < 0 ? target.length : overIndex))
  }

  const onDragEnd = ({ active: dragged, over }: DragEndEvent) => {
    const list = preview ?? tasks
    setActiveId(null)
    setPreview(null)
    const task = tasks.find((item) => item.id === dragged.id)
    if (!over || !task) return
    const to = findStatus(over.id, list)
    if (!to) return
    const ids = toColumns(list)[to].map((item) => item.id)
    const from = ids.indexOf(task.id)
    const overIndex = statusOfColumn(over.id) ? ids.length - 1 : ids.indexOf(String(over.id))
    const index = from >= 0 && overIndex >= 0 ? arrayMove(ids, from, overIndex).indexOf(task.id) : Math.max(overIndex, 0)
    const before = toColumns(tasks)[task.status].map((item) => item.id)
    if (to === task.status && before.indexOf(task.id) === index) return
    void commitMove(task, to, index)
  }

  const remove = async (task: Task) => {
    try {
      await tasksApi.remove(team.id, task.id)
      dropTask(queryClient, team.id, task.id)
      toast.success(`Deleted #${task.number}.`)
      setToDelete(null)
      setDialog(null)
    } catch (error) {
      toast.error(toApiError(error).message)
    }
  }

  const total = tasks.length
  const done = tasks.filter((task) => task.status === 'DONE').length

  return (
    <section aria-labelledby="tasks-title" className="@container">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="tasks-title" className="text-lg font-semibold tracking-tight">
            Tasks
          </h2>
          {total > 0 ? (
            <p className="font-mono text-xs text-muted-foreground">
              {done} of {total} done
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" aria-pressed={mineOnly} onClick={() => setMineOnly((value) => !value)}>
            {mineOnly ? 'Showing my tasks' : 'Only my tasks'}
          </Button>
          <Button size="sm" onClick={() => setDialog({ mode: 'create', status: 'TODO' })}>
            <Plus strokeWidth={1.75} aria-hidden="true" />
            New task
          </Button>
        </div>
      </div>

      {status === 'reconnecting' ? (
        <p role="status" className="mb-3 flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-sm">
          <WifiOff className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          Reconnecting… changes from others appear when the connection is back.
        </p>
      ) : null}

      {board.isPending ? (
        <div className="grid gap-4 @3xl:grid-cols-3" aria-busy="true" aria-label="Loading tasks">
          {TASK_STATUSES.map((column) => (
            <div key={column} className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ))}
        </div>
      ) : board.isError ? (
        <ErrorState message={toApiError(board.error).message} onRetry={() => void board.refetch()} />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setActiveId(null)
            setPreview(null)
          }}
          accessibility={{
            screenReaderInstructions: {
              draggable:
                'To move a task, press space or enter. Use the arrow keys to move it, space or enter to drop, escape to cancel.',
            },
          }}
        >
          <div className="grid items-start gap-4 @3xl:grid-cols-3">
            {TASK_STATUSES.map((column) => (
              <BoardColumn
                key={column}
                status={column}
                columns={columns}
                now={now}
                emptyText={
                  mineOnly
                    ? 'Nothing assigned to you here.'
                    : column === 'TODO'
                      ? 'Add the first small step.'
                      : 'Drag a card here.'
                }
                onAdd={() => setDialog({ mode: 'create', status: column })}
                onOpen={(task) => setDialog({ mode: 'edit', taskId: task.id })}
                onMoveTo={(task, to) => void commitMove(task, to, 0)}
              />
            ))}
          </div>
          <DragOverlay>{active ? <TaskCard task={active} now={now} lifted /> : null}</DragOverlay>
        </DndContext>
      )}

      {board.isSuccess && total === 0 ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <ListChecks className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Break the idea into tasks small enough to finish in a sitting or two.
        </p>
      ) : null}

      <TaskDialog
        teamId={team.id}
        members={team.members}
        state={dialog}
        task={editing}
        canDelete={!!editing && (isOwner || editing.createdBy?.id === me.id)}
        onDelete={(task) => setToDelete(task)}
        onClose={() => setDialog(null)}
      />

      <Dialog open={toDelete !== null} onOpenChange={(open) => (open ? null : setToDelete(null))}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete #{toDelete?.number}?</DialogTitle>
            <DialogDescription>
              “{toDelete?.title}” is removed for the whole team. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep it</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => toDelete && void remove(toDelete)}>
              Delete task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

interface BoardColumnProps {
  status: TaskStatus
  columns: Columns
  now: Date
  emptyText: string
  onAdd: () => void
  onOpen: (task: Task) => void
  onMoveTo: (task: Task, status: TaskStatus) => void
}

function BoardColumn({ status, columns, now, emptyText, onAdd, onOpen, onMoveTo }: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(status) })
  const items = columns[status]
  const headingId = `column-${status}`
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={cn(
        'flex min-h-32 flex-col rounded-xl border border-border bg-muted/40 p-2 transition-colors',
        isOver && 'border-ring/50 bg-accent/60',
      )}
    >
      <div className="flex items-center justify-between gap-2 px-1.5 pt-1 pb-2">
        <h3 id={headingId} className="flex items-center gap-2 text-sm font-medium">
          {STATUS_LABELS[status]}
          <span className="font-mono text-xs text-muted-foreground">{items.length}</span>
        </h3>
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground"
          aria-label={`Add a task to ${STATUS_LABELS[status]}`}
          onClick={onAdd}
        >
          <Plus strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </div>
      <SortableContext items={items.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <ol className="flex flex-1 flex-col gap-2" aria-label={`${STATUS_LABELS[status]} tasks`}>
          {items.map((task) => (
            <SortableTask key={task.id} task={task} now={now} onOpen={onOpen} onMoveTo={onMoveTo} />
          ))}
          {items.length === 0 ? (
            <li className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
              {emptyText}
            </li>
          ) : null}
        </ol>
      </SortableContext>
    </section>
  )
}

function SortableTask({
  task,
  now,
  onOpen,
  onMoveTo,
}: {
  task: Task
  now: Date
  onOpen: (task: Task) => void
  onMoveTo: (task: Task, status: TaskStatus) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  return (
    <li>
      <TaskCard
        ref={setNodeRef}
        task={task}
        now={now}
        ghost={isDragging}
        onOpen={onOpen}
        onMoveTo={onMoveTo}
        style={{ transform: CSS.Translate.toString(transform), transition }}
        {...attributes}
        {...listeners}
        aria-roledescription="Draggable task"
        aria-label={`#${task.number} ${task.title}, ${STATUS_LABELS[task.status]}`}
      />
    </li>
  )
}
