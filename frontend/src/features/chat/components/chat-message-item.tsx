import { useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { Flag, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { UserAvatar } from '@/components/common/user-avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { timeLabel } from '../grouping'
import { EDIT_WINDOW_MS, MESSAGE_MAX, type ChatMessage } from '../types'

interface ChatMessageItemProps {
  message: ChatMessage
  startsGroup: boolean
  isMine: boolean
  /** Team owners may delete anyone's message. */
  canModerate: boolean
  now: Date
  onEdit: (message: ChatMessage, body: string) => Promise<unknown>
  onDelete: (message: ChatMessage) => void
  /** Others' messages can be reported. */
  onReport?: (message: ChatMessage) => void
}

/** One message; the first of a run shows who wrote it. Own messages can be edited (15 min) and deleted. */
export function ChatMessageItem({
  message,
  startsGroup,
  isMine,
  canModerate,
  now,
  onEdit,
  onDelete,
  onReport,
}: ChatMessageItemProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.body ?? '')
  const at = new Date(message.createdAt)
  const name = message.sender?.displayName ?? 'Former member'
  const canEdit = isMine && !message.deleted && now.getTime() - at.getTime() < EDIT_WINDOW_MS
  const canDelete = !message.deleted && (isMine || canModerate)
  const canReport = !message.deleted && !isMine && !!onReport

  const save = async () => {
    const body = draft.trim()
    if (!body || body.length > MESSAGE_MAX) return
    if (body === message.body) {
      setEditing(false)
      return
    }
    try {
      await onEdit(message, body)
      setEditing(false)
    } catch {
      // reported by the caller; stay in edit mode
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setEditing(false)
      setDraft(message.body ?? '')
    } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void save()
    }
  }

  return (
    <li className={cn('group relative flex gap-3 rounded-md px-2 hover:bg-accent/60', startsGroup ? 'mt-3 pt-1' : '')}>
      <div className="w-8 shrink-0">
        {startsGroup ? (
          message.sender ? (
            <Link to={`/app/profile/${message.sender.username}`} tabIndex={-1} aria-hidden="true">
              <UserAvatar name={name} src={message.sender.avatarUrl} size="sm" />
            </Link>
          ) : (
            <UserAvatar name={name} src={null} size="sm" />
          )
        ) : null}
      </div>
      <div className="min-w-0 flex-1 pb-0.5">
        {startsGroup ? (
          <p className="flex items-baseline gap-2">
            <span className="text-sm font-medium">{name}</span>
            <time dateTime={message.createdAt} className="font-mono text-[0.6875rem] text-muted-foreground">
              {timeLabel(at)}
            </time>
          </p>
        ) : (
          <span className="sr-only">
            {name}, {timeLabel(at)}
          </span>
        )}
        {message.deleted ? (
          <p className="text-sm text-muted-foreground italic">Message deleted</p>
        ) : editing ? (
          <div className="mt-1">
            <label htmlFor={`edit-${message.id}`} className="sr-only">
              Edit message
            </label>
            <textarea
              id={`edit-${message.id}`}
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              className="field-sizing-content max-h-40 min-h-10 w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <div className="mt-1 flex gap-2">
              <Button size="xs" onClick={() => void save()} disabled={!draft.trim()}>
                Save
              </Button>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  setEditing(false)
                  setDraft(message.body ?? '')
                }}
              >
                Cancel
              </Button>
              <span className="self-center text-xs text-muted-foreground">Enter to save, Esc to cancel</span>
            </div>
          </div>
        ) : (
          <p className="text-sm break-words whitespace-pre-wrap">
            {message.body}
            {message.editedAt ? <span className="ml-1.5 text-xs text-muted-foreground">(edited)</span> : null}
          </p>
        )}
      </div>
      {(canEdit || canDelete || canReport) && !editing ? (
        <div className="absolute top-0 right-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon-xs" aria-label={`Actions for message from ${name} at ${timeLabel(at)}`}>
                <MoreHorizontal strokeWidth={1.75} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {canEdit ? (
                <DropdownMenuItem
                  onSelect={() => {
                    setDraft(message.body ?? '')
                    setEditing(true)
                  }}
                >
                  <Pencil strokeWidth={1.75} aria-hidden="true" />
                  Edit
                </DropdownMenuItem>
              ) : null}
              {canReport ? (
                <DropdownMenuItem onSelect={() => onReport?.(message)}>
                  <Flag strokeWidth={1.75} aria-hidden="true" />
                  Report
                </DropdownMenuItem>
              ) : null}
              {canDelete ? (
                <DropdownMenuItem variant="destructive" onSelect={() => onDelete(message)}>
                  <Trash2 strokeWidth={1.75} aria-hidden="true" />
                  Delete
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}
    </li>
  )
}
