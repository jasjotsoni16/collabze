import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { NotificationPage } from './types'

/** New notifications are pushed live; this slow poll only covers a connection that silently stopped. */
export const UNREAD_POLL_MS = 5 * 60_000

export const notificationKeys = {
  all: ['notifications'] as const,
  list: () => [...notificationKeys.all, 'list'] as const,
  unread: () => [...notificationKeys.all, 'unread'] as const,
}

export const notificationsApi = {
  page: (before?: string) =>
    api
      .get<NotificationPage>('/me/notifications', { params: before ? { before } : undefined })
      .then((response) => response.data),
  unreadCount: () =>
    api.get<{ count: number }>('/me/notifications/unread-count').then((response) => response.data.count),
  markRead: (id: string) => api.post<void>(`/me/notifications/${encodeURIComponent(id)}/read`).then(() => undefined),
  markAllRead: () => api.post<void>('/me/notifications/read-all').then(() => undefined),
}

/** Newest first, 20 a page; `fetchNextPage` loads older ones. */
export function useNotifications() {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(),
    queryFn: ({ pageParam }) => notificationsApi.page(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore ? last.items.at(-1)?.id : undefined),
  })
}

/**
 * Unread count for the badge. Pushes refresh it (see `useLiveUpdates`); it is also refetched on focus and slowly
 * polled. When it changes, the list is marked stale so it shows the new ones next time it is opened.
 */
export function useUnreadCount() {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: notificationKeys.unread(),
    queryFn: async () => {
      const previous = queryClient.getQueryData<number>(notificationKeys.unread())
      const count = await notificationsApi.unreadCount()
      if (previous !== undefined && count !== previous) {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.list() })
      }
      return count
    },
    refetchInterval: UNREAD_POLL_MS,
    refetchOnWindowFocus: true,
  })
}

type ListData = InfiniteData<NotificationPage, string | undefined>

function setRead(queryClient: ReturnType<typeof useQueryClient>, isTarget: (id: string) => boolean) {
  queryClient.setQueryData<ListData>(notificationKeys.list(), (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((item) => (isTarget(item.id) ? { ...item, read: true } : item)),
          })),
        }
      : data,
  )
}

/** Marks one as read straight away in the cache; the server catches up in the background. */
export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: notificationsApi.markRead,
    onMutate: (id: string) => {
      setRead(queryClient, (itemId) => itemId === id)
      queryClient.setQueryData<number>(notificationKeys.unread(), (count) => Math.max(0, (count ?? 1) - 1))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.unread() }),
  })
}

export function useMarkAllRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      setRead(queryClient, () => true)
      queryClient.setQueryData<number>(notificationKeys.unread(), 0)
    },
  })
}
