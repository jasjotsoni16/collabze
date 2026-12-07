package com.collabze.chat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * One chat message. A deleted message keeps its place with {@code body} null; the sender is read fresh.
 */
public record ChatMessageView(UUID id, UUID teamId, Sender sender, String body, Instant createdAt, Instant editedAt,
        boolean deleted) {

    /** Null sender: the account is gone. */
    public record Sender(UUID id, String username, String displayName, String avatarUrl) {
    }

    /** Newest first; pass the last id as {@code before} for older messages. */
    public record Page(List<ChatMessageView> items, boolean hasMore) {
    }

    public record Unread(UUID teamId, long count) {
    }

    /** What subscribers of {@code /topic/teams/{id}/chat} receive. */
    public record Event(String type, ChatMessageView message) {

        static Event created(ChatMessageView message) {
            return new Event("created", message);
        }

        static Event updated(ChatMessageView message) {
            return new Event("updated", message);
        }

        static Event deleted(ChatMessageView message) {
            return new Event("deleted", message);
        }
    }
}
