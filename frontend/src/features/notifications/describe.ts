import type { AppNotification } from './types'

/** Plain text, or a name/title to emphasise. */
export type Segment = string | { strong: string }

export interface NotificationText {
  segments: Segment[]
  /** Where clicking it goes. */
  href: string
}

/** Words a notification. Pure, so it is easy to test and reuse (list, dashboard, later live toasts). */
export function describeNotification({ type, actor, payload }: AppNotification): NotificationText {
  const who: Segment = { strong: actor?.displayName ?? 'Someone' }
  const idea: Segment = { strong: payload.ideaTitle ?? payload.teamName ?? 'an idea' }
  const team: Segment = { strong: payload.teamName ?? payload.ideaTitle ?? 'your team' }
  const role = payload.roleTitle ?? 'a role'
  const ideaHref = payload.ideaId ? `/ideas/${payload.ideaId}` : '/app'
  const teamHref = payload.teamId ? `/app/teams/${payload.teamId}` : ideaHref

  switch (type) {
    case 'APPLICATION_RECEIVED':
      return { segments: [who, ` applied to be ${role} on `, idea], href: ideaHref }
    case 'APPLICATION_ACCEPTED':
      return { segments: [who, ` accepted you as ${role} on `, idea], href: teamHref }
    case 'APPLICATION_DECLINED':
      return { segments: [who, ` declined your application for ${role} on `, idea], href: ideaHref }
    case 'MEMBER_JOINED':
      return { segments: [who, ' joined ', team, ` as ${role}`], href: teamHref }
    case 'MEMBER_LEFT':
      return { segments: [who, ' left ', team], href: teamHref }
    case 'REMOVED_FROM_TEAM':
      return { segments: [who, ' removed you from ', team], href: ideaHref }
    case 'OWNERSHIP_RECEIVED':
      return { segments: [who, ' made you the owner of ', team], href: teamHref }
    case 'IDEA_SHIPPED':
      return { segments: [who, ' marked ', idea, ' as shipped'], href: teamHref }
    case 'IDEA_CLOSED':
      return { segments: [who, ' closed ', idea], href: ideaHref }
    case 'TASK_ASSIGNED':
      return {
        segments: [who, ' assigned you ', { strong: `#${payload.number ?? '?'} ${payload.title ?? 'a task'}` }, ' in ', team],
        href: payload.teamId ? `/app/teams/${payload.teamId}/tasks` : '/app/teams',
      }
  }
}

/** The sentence as plain text, for labels and tests. */
export function notificationSentence(notification: AppNotification): string {
  return describeNotification(notification)
    .segments.map((segment) => (typeof segment === 'string' ? segment : segment.strong))
    .join('')
}

/** Accessible name for a link to the notifications page. */
export const unreadLabel = (count: number | undefined) =>
  count ? `Notifications, ${count} unread` : 'Notifications'
