export type NotificationType =
  | 'APPLICATION_RECEIVED'
  | 'APPLICATION_ACCEPTED'
  | 'APPLICATION_DECLINED'
  | 'MEMBER_JOINED'
  | 'MEMBER_LEFT'
  | 'REMOVED_FROM_TEAM'
  | 'OWNERSHIP_RECEIVED'
  | 'IDEA_SHIPPED'
  | 'IDEA_CLOSED'
  | 'TASK_ASSIGNED'

/** Who caused it; null if their account is gone. Read fresh, so the name and avatar are current. */
export interface NotificationActor {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

/** Ids and titles as they were when it happened; which keys are present depends on the type. */
export interface NotificationPayload {
  ideaId?: string
  ideaTitle?: string
  teamId?: string
  teamName?: string
  roleTitle?: string
  applicationId?: string
  /** TASK_ASSIGNED: the task as it was when assigned. */
  taskId?: string
  number?: string
  title?: string
}

/** One notification (GET /me/notifications). Named so it does not clash with the DOM's Notification. */
export interface AppNotification {
  id: string
  type: NotificationType
  actor: NotificationActor | null
  payload: NotificationPayload
  read: boolean
  createdAt: string
}

export interface NotificationPage {
  items: AppNotification[]
  hasMore: boolean
}
