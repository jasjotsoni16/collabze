package com.collabze.activity;

/** One line in a team's shared log. Task payloads carry {@code number} and {@code title} as they were. */
public enum ActivityType {
    MEMBER_JOINED,
    MEMBER_LEFT,
    /** Actor: the owner; subject: the member removed. */
    MEMBER_REMOVED,
    /** Actor: the former owner; subject: the new owner. */
    OWNERSHIP_TRANSFERRED,
    /** Payload {@code from} and {@code to} are idea statuses. */
    STATUS_CHANGED,
    /** Subject: the assignee, when it was assigned as it was added. */
    TASK_CREATED,
    /** Subject: the assignee. */
    TASK_ASSIGNED,
    /** Payload {@code fromColumn} and {@code toColumn} are task statuses. */
    TASK_STATUS_CHANGED,
    TASK_DELETED
}
