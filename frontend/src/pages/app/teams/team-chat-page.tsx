import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { MessagesSquare, WifiOff } from 'lucide-react'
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
import { chatApi, chatKeys, setUnread, upsertMessage, useChatHistory } from '@/features/chat/api'
import { ChatComposer } from '@/features/chat/components/chat-composer'
import { ChatMessageItem } from '@/features/chat/components/chat-message-item'
import { toRows } from '@/features/chat/grouping'
import type { ChatEvent, ChatMessage } from '@/features/chat/types'
import { useOnReconnect, useRealtime, useRealtimeStatus } from '@/realtime/hooks'
import { ReportDialog } from '@/features/safety/components/report-dialog'
import type { ReportTarget } from '@/features/safety/types'
import { useMinuteClock } from '@/lib/use-minute-clock'
import { useTeamContext } from './team-context'

/** Within this distance of the bottom, new messages keep the view pinned to the latest one. */
const PIN_DISTANCE_PX = 120

/** The team's channel: history (older on demand), live messages, edit and delete. Members only. */
export default function TeamChatPage() {
  const { team, now: fixedNow } = useTeamContext()
  const me = useCurrentUser()
  const queryClient = useQueryClient()
  const history = useChatHistory(team.id)
  const status = useRealtimeStatus()
  const [toDelete, setToDelete] = useState<ChatMessage | null>(null)
  const [reporting, setReporting] = useState<ReportTarget | null>(null)

  const scroller = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const keepFromBottom = useRef<number | null>(null)

  const messages = useMemo(() => history.data?.pages.flatMap((page) => page.items) ?? [], [history.data])
  const now = useMinuteClock(fixedNow)
  const rows = useMemo(() => toRows(messages, now), [messages, now])
  const newest = messages[0]
  const newestId = newest?.id
  const oldestId = messages.at(-1)?.id

  useRealtime<ChatEvent>(`/topic/teams/${team.id}/chat`, (event) => upsertMessage(queryClient, event.message))
  useOnReconnect(() => void queryClient.invalidateQueries({ queryKey: chatKeys.history(team.id) }))

  // Reading the channel clears its unread count (shortly after the latest message, while the tab is visible).
  useEffect(() => {
    if (!newestId || document.visibilityState === 'hidden') return
    const timer = setTimeout(() => {
      chatApi
        .markRead(team.id)
        .then(() => setUnread(queryClient, team.id, 0))
        .catch(() => undefined)
    }, 500)
    return () => clearTimeout(timer)
  }, [newestId, team.id, queryClient])

  // Older messages load above: keep what the reader was looking at in place.
  useLayoutEffect(() => {
    const element = scroller.current
    if (element && keepFromBottom.current !== null) {
      element.scrollTop = element.scrollHeight - keepFromBottom.current
      keepFromBottom.current = null
    }
  }, [oldestId])

  // New messages: follow them if the reader is at the bottom, or if they wrote it.
  useLayoutEffect(() => {
    const element = scroller.current
    if (!element || !newest || keepFromBottom.current !== null) return
    if (pinned.current || newest.sender?.id === me.id) element.scrollTop = element.scrollHeight
  }, [newest, me.id])

  const loadOlder = () => {
    const element = scroller.current
    if (element) keepFromBottom.current = element.scrollHeight - element.scrollTop
    void history.fetchNextPage()
  }

  const send = async (body: string) => {
    try {
      const sent = await chatApi.send(team.id, body)
      pinned.current = true
      upsertMessage(queryClient, sent)
      setUnread(queryClient, team.id, 0)
    } catch (error) {
      toast.error(toApiError(error).message)
      throw error
    }
  }

  const edit = async (message: ChatMessage, body: string) => {
    try {
      upsertMessage(queryClient, await chatApi.edit(team.id, message.id, body))
    } catch (error) {
      toast.error(toApiError(error).message)
      throw error
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    const message = toDelete
    setToDelete(null)
    try {
      await chatApi.remove(team.id, message.id)
      upsertMessage(queryClient, { ...message, deleted: true, body: null })
    } catch (error) {
      toast.error(toApiError(error).message)
    }
  }

  return (
    <section aria-labelledby="chat-title">
      <h2 id="chat-title" className="sr-only">
        Team chat
      </h2>
      <div className="flex h-[min(68dvh,44rem)] min-h-80 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        {status === 'reconnecting' ? (
          <p
            role="status"
            className="flex items-center gap-2 border-b border-border bg-warning-soft px-4 py-2 text-xs text-warning"
          >
            <WifiOff className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Reconnecting… new messages appear when the connection is back.
          </p>
        ) : null}
        <div
          ref={scroller}
          className="flex-1 overflow-y-auto px-2 py-3 sm:px-3"
          onScroll={(event) => {
            const element = event.currentTarget
            pinned.current = element.scrollHeight - element.scrollTop - element.clientHeight < PIN_DISTANCE_PX
          }}
        >
          {history.isPending ? (
            <div className="space-y-4 p-2" aria-busy="true" aria-label="Loading messages">
              {[0, 1, 2].map((index) => (
                <div key={index} className="flex gap-3">
                  <Skeleton className="size-8 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-3.5 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : history.isError ? (
            <ErrorState message={toApiError(history.error).message} onRetry={() => void history.refetch()} />
          ) : messages.length === 0 ? (
            <div className="grid h-full place-items-center px-6 text-center">
              <div>
                <MessagesSquare className="mx-auto size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
                <p className="mt-3 text-sm font-medium">No messages yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Say hello and agree on a first small goal.</p>
              </div>
            </div>
          ) : (
            <>
              {history.hasNextPage ? (
                <div className="flex justify-center pb-2">
                  <Button variant="ghost" size="sm" disabled={history.isFetchingNextPage} onClick={loadOlder}>
                    {history.isFetchingNextPage ? 'Loading…' : 'Load older messages'}
                  </Button>
                </div>
              ) : (
                <p className="pb-2 text-center font-mono text-xs text-muted-foreground">
                  This is the start of {team.name}.
                </p>
              )}
              <ol role="log" aria-label="Messages" aria-live="polite" aria-relevant="additions">
                {rows.map(({ message, startsGroup, day }) => (
                  <ChatRowView
                    key={message.id}
                    day={day}
                    item={
                      <ChatMessageItem
                        message={message}
                        startsGroup={startsGroup}
                        isMine={message.sender?.id === me.id}
                        canModerate={team.viewer.isOwner}
                        now={now}
                        onEdit={edit}
                        onDelete={setToDelete}
                        onReport={(item) => setReporting({ type: 'MESSAGE', id: item.id, label: 'this message' })}
                      />
                    }
                  />
                ))}
              </ol>
            </>
          )}
        </div>
        <ChatComposer placeholder={`Message ${team.name}`} onSend={send} />
      </div>

      <Dialog open={toDelete !== null} onOpenChange={(open) => (open ? null : setToDelete(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this message?</DialogTitle>
            <DialogDescription>Everyone on the team sees “Message deleted” in its place.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" onClick={() => void confirmDelete()}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ReportDialog target={reporting} onClose={() => setReporting(null)} />
    </section>
  )
}

/** A day divider (when the day changes) followed by the message. */
function ChatRowView({ day, item }: { day: string | null; item: ReactNode }) {
  if (!day) return item
  return (
    <>
      <li role="separator" aria-label={day} className="my-4 flex items-center gap-3 px-2">
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[0.6875rem] text-muted-foreground">{day}</span>
        <span className="h-px flex-1 bg-border" />
      </li>
      {item}
    </>
  )
}
