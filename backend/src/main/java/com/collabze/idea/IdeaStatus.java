package com.collabze.idea;

import java.util.EnumSet;
import java.util.Set;

/** Lifecycle: OPEN → TEAM_FORMING → IN_PROGRESS → SHIPPED, or ABANDONED at any point. */
public enum IdeaStatus {
    OPEN,
    TEAM_FORMING,
    IN_PROGRESS,
    SHIPPED,
    ABANDONED;

    /** Statuses that count as live: listed, editable and counted against the owner's limit. */
    public static final Set<IdeaStatus> ACTIVE = EnumSet.of(OPEN, TEAM_FORMING, IN_PROGRESS);

    /** Statuses in which roles can still be applied to; these are the ideas Explore lists. */
    public static final Set<IdeaStatus> RECRUITING = EnumSet.of(OPEN, TEAM_FORMING);

    public boolean isActive() {
        return ACTIVE.contains(this);
    }
}
