export interface ChatSender {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

/** One message (GET /teams/{id}/messages). A deleted one keeps its place with `body` null. */
export interface ChatMessage {
  id: string
  teamId: string
  /** Null if the account is gone. */
  sender: ChatSender | null
  body: string | null
  createdAt: string
  editedAt: string | null
  deleted: boolean
}

/** Newest first. */
export interface ChatPage {
  items: ChatMessage[]
  hasMore: boolean
}

/** What arrives on /topic/teams/{id}/chat. */
export interface ChatEvent {
  type: 'created' | 'updated' | 'deleted'
  message: ChatMessage
}

export interface ChatUnread {
  teamId: string
  count: number
}

export const MESSAGE_MAX = 4000
/** Senders can edit for this long (the server enforces it). */
export const EDIT_WINDOW_MS = 15 * 60_000
