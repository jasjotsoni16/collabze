import { useInfiniteQuery, useQuery, type InfiniteData, type QueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { ChatMessage, ChatPage, ChatUnread } from './types'

export const chatKeys = {
  all: ['chat'] as const,
  history: (teamId: string) => [...chatKeys.all, 'history', teamId] as const,
  unread: () => [...chatKeys.all, 'unread'] as const,
}

const base = (teamId: string) => `/teams/${encodeURIComponent(teamId)}/messages`

export const chatApi = {
  history: (teamId: string, before?: string) =>
    api.get<ChatPage>(base(teamId), { params: before ? { before } : undefined }).then((response) => response.data),
  send: (teamId: string, body: string) =>
    api.post<ChatMessage>(base(teamId), { body }).then((response) => response.data),
  edit: (teamId: string, messageId: string, body: string) =>
    api.patch<ChatMessage>(`${base(teamId)}/${encodeURIComponent(messageId)}`, { body }).then((r) => r.data),
  remove: (teamId: string, messageId: string) =>
    api.delete<void>(`${base(teamId)}/${encodeURIComponent(messageId)}`).then(() => undefined),
  markRead: (teamId: string) => api.post<void>(`${base(teamId)}/read`).then(() => undefined),
  unread: () => api.get<ChatUnread[]>('/me/chat/unread').then((response) => response.data),
}

/** Pages newest first, 50 at a time; `fetchNextPage` loads older messages. */
export function useChatHistory(teamId: string) {
  return useInfiniteQuery({
    queryKey: chatKeys.history(teamId),
    queryFn: ({ pageParam }) => chatApi.history(teamId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore ? last.items.at(-1)?.id : undefined),
    // Live events keep it current while the chat is open; opening it again refetches what was missed meanwhile.
    staleTime: Infinity,
    refetchOnMount: 'always',
  })
}

/** Unread messages per team, as a lookup. */
export function useChatUnread(enabled = true) {
  return useQuery({
    queryKey: chatKeys.unread(),
    queryFn: chatApi.unread,
    enabled,
    select: (rows) => new Map(rows.map((row) => [row.teamId, row.count])),
  })
}

type History = InfiniteData<ChatPage, string | undefined>

/** Adds a new message, or replaces one with the same id (edits, deletes, our own echo). */
export function upsertMessage(queryClient: QueryClient, message: ChatMessage) {
  queryClient.setQueryData<History>(chatKeys.history(message.teamId), (data) => {
    if (!data) return data
    const exists = data.pages.some((page) => page.items.some((item) => item.id === message.id))
    if (exists) {
      return {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map((item) => (item.id === message.id ? message : item)),
        })),
      }
    }
    const [first, ...rest] = data.pages
    return { ...data, pages: [{ ...first, items: [message, ...first.items] }, ...rest] }
  })
}

export function setUnread(queryClient: QueryClient, teamId: string, count: number) {
  queryClient.setQueryData<ChatUnread[]>(chatKeys.unread(), (rows) =>
    rows?.map((row) => (row.teamId === teamId ? { ...row, count } : row)),
  )
}
