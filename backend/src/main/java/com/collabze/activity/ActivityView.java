package com.collabze.activity;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** One entry of a team's activity log; people are read fresh, the payload is as it was. */
public record ActivityView(UUID id, ActivityType type, Person actor, Person subject, Map<String, Object> payload,
        Instant createdAt) {

    public record Person(UUID id, String username, String displayName, String avatarUrl) {
    }

    /** Newest first; pass the last id as {@code before} for the next page. */
    public record Page(List<ActivityView> items, boolean hasMore) {
    }
}
