package com.collabze.notification;

/** What happened; the client words each one. */
public enum NotificationType {
    /** To the owner: someone applied. */
    APPLICATION_RECEIVED,
    /** To the applicant. */
    APPLICATION_ACCEPTED,
    /** To the applicant. */
    APPLICATION_DECLINED,
    /** To the other members (not the owner, who accepted them). */
    MEMBER_JOINED,
    /** To the remaining members. */
    MEMBER_LEFT,
    /** To the person removed. */
    REMOVED_FROM_TEAM,
    /** To the new owner. */
    OWNERSHIP_RECEIVED,
    /** To the members, not the owner. */
    IDEA_SHIPPED,
    /** To the members, not the owner. */
    IDEA_CLOSED,
    /** To the assignee, unless they assigned themselves. */
    TASK_ASSIGNED
}
