import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { applicationKeys } from '@/features/applications/api'
import { useCurrentUser } from '@/features/auth/use-session'
import { chatKeys } from '@/features/chat/api'
import type { ChatEvent } from '@/features/chat/types'
import { notificationKeys } from '@/features/notifications/api'
import { describeNotification, notificationSentence } from '@/features/notifications/describe'
import type { AppNotification } from '@/features/notifications/types'
import { ideaKeys } from '@/features/ideas/api'
import { teamKeys, useMyTeams } from '@/features/teams/api'
import { useOnReconnect, useRealtime } from './hooks'
import { realtime } from './realtime'

/**
 * App-wide live updates, mounted once in the signed-in shell:
 * - new notifications refresh the badge and list, show a toast, and refresh what they are about
 *   (applications, teams, ideas), so an acceptance shows the new team and subscribes to its chat;
 * - a message in any of my teams refreshes the unread chat counts;
 * - after a reconnect, both refetch whatever was missed.
 */
export function useLiveUpdates() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const teams = useMyTeams()
  const teamIds = (teams.data ?? []).map((team) => team.id).join(',')

  const refreshAll = () => {
    for (const queryKey of [notificationKeys.all, applicationKeys.all, teamKeys.all, ideaKeys.all]) {
      void queryClient.invalidateQueries({ queryKey })
    }
  }

  useRealtime<AppNotification>('/user/queue/notifications', (notification) => {
    refreshAll()
    const { href } = describeNotification(notification)
    toast(notificationSentence(notification), {
      action: { label: 'Open', onClick: () => navigate(href) },
    })
  })

  useEffect(() => {
    if (!teamIds) return
    const stops = teamIds.split(',').map((teamId) =>
      realtime.subscribe(`/topic/teams/${teamId}/chat`, (body) => {
        const event = body as ChatEvent
        if (event.message.sender?.id !== me.id) void queryClient.invalidateQueries({ queryKey: chatKeys.unread() })
      }),
    )
    return () => stops.forEach((stop) => stop())
  }, [teamIds, me.id, queryClient])

  useOnReconnect(() => {
    refreshAll()
    void queryClient.invalidateQueries({ queryKey: chatKeys.unread() })
  })
}
