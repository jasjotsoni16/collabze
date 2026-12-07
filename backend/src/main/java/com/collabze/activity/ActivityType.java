package com.collabze.activity;

/** One line in a team's shared log. Task events arrive with the task board. */
public enum ActivityType {
    MEMBER_JOINED,
    MEMBER_LEFT,
    /** Actor: the owner; subject: the member removed. */
    MEMBER_REMOVED,
    /** Actor: the former owner; subject: the new owner. */
    OWNERSHIP_TRANSFERRED,
    /** Payload {@code from} and {@code to} are idea statuses. */
    STATUS_CHANGED
}
