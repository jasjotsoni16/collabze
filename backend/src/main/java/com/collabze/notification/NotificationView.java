package com.collabze.notification;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * One notification. {@code payload} holds what the text needs (idea title, role title) as it was when it happened,
 * plus ids for the link; {@code actor} is read fresh, so names and avatars are current.
 */
public record NotificationView(UUID id, NotificationType type, Actor actor, Map<String, Object> payload,
        boolean read, Instant createdAt) {

    public record Actor(UUID id, String username, String displayName, String avatarUrl) {
    }

    /** A page of the list, newest first; pass the last id as {@code before} for the next one. */
    public record Page(List<NotificationView> items, boolean hasMore) {
    }

    public record UnreadCount(long count) {
    }
}
