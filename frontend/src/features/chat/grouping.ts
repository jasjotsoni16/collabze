import type { ChatMessage } from './types'

/** Messages from one person closer together than this share a header. */
const GROUP_GAP_MS = 5 * 60_000

export interface ChatRow {
  message: ChatMessage
  /** First message of a run by the same sender: show the name and avatar. */
  startsGroup: boolean
  /** A new calendar day starts here (in the viewer's time zone): show a divider with this label. */
  day: string | null
}

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`

export function dayLabel(date: Date, now: Date): string {
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (dayKey(date) === dayKey(now)) return 'Today'
  if (dayKey(date) === dayKey(yesterday)) return 'Yesterday'
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}

export const timeLabel = (date: Date) => date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

/** Oldest first, with group and day markers, from pages that arrive newest first. */
export function toRows(newestFirst: ChatMessage[], now: Date = new Date()): ChatRow[] {
  const messages = [...newestFirst].reverse()
  return messages.map((message, index) => {
    const previous = messages[index - 1]
    const at = new Date(message.createdAt)
    const newDay = !previous || dayKey(new Date(previous.createdAt)) !== dayKey(at)
    const startsGroup =
      newDay ||
      !previous ||
      previous.deleted ||
      previous.sender?.id !== message.sender?.id ||
      at.getTime() - new Date(previous.createdAt).getTime() > GROUP_GAP_MS
    return { message, startsGroup, day: newDay ? dayLabel(at, now) : null }
  })
}
