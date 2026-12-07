package com.collabze.notification;

import com.collabze.common.error.NotFoundException;
import com.collabze.realtime.RealtimePublisher;
import com.collabze.user.UserService;
import com.collabze.user.UserService.Member;
import java.time.Clock;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Personal notifications: written by this module's event listeners, read and marked by their recipient. */
@Service
public class NotificationService {

    static final int PAGE_SIZE = 20;
    private static final TypeReference<Map<String, Object>> PAYLOAD = new TypeReference<>() {
    };

    private final NotificationStore store;
    private final UserService users;
    private final JsonMapper json;
    private final Clock clock;
    private final RealtimePublisher realtime;

    NotificationService(NotificationStore store, UserService users, JsonMapper json, Clock clock,
            RealtimePublisher realtime) {
        this.store = store;
        this.users = users;
        this.json = json;
        this.clock = clock;
        this.realtime = realtime;
    }

    /**
     * Stores one notification per recipient (the actor never notifies themselves) and pushes it to their open tabs
     * once stored.
     */
    @Transactional
    void send(Collection<UUID> recipientIds, UUID actorId, NotificationType type, Map<String, Object> payload) {
        List<UUID> recipients = recipientIds.stream().distinct().filter(id -> !id.equals(actorId)).toList();
        if (recipients.isEmpty()) {
            return;
        }
        java.time.Instant now = clock.instant();
        Map<UUID, UUID> ids = store.insert(recipients, actorId, type, json.writeValueAsString(payload), now);
        Member actor = actorId == null ? null : users.members(List.of(actorId)).get(actorId);
        NotificationView.Actor actorView = actor == null ? null
                : new NotificationView.Actor(actor.id(), actor.username(), actor.displayName(), actor.avatarUrl());
        ids.forEach((recipientId, id) -> realtime.notification(recipientId,
                new NotificationView(id, type, actorView, payload, false, now)));
    }

    /** @param beforeId the last id of the previous page, or null for the newest */
    @Transactional(readOnly = true)
    public NotificationView.Page list(UUID recipientId, UUID beforeId) {
        List<NotificationStore.Row> rows = store.page(recipientId, beforeId, PAGE_SIZE + 1);
        boolean hasMore = rows.size() > PAGE_SIZE;
        List<NotificationStore.Row> page = hasMore ? rows.subList(0, PAGE_SIZE) : rows;
        Map<UUID, Member> actors = users.members(page.stream().map(NotificationStore.Row::actorId)
                .filter(java.util.Objects::nonNull).toList());
        List<NotificationView> items = page.stream().map(row -> {
            Member actor = row.actorId() == null ? null : actors.get(row.actorId());
            return new NotificationView(row.id(), NotificationType.valueOf(row.type()),
                    actor == null ? null : new NotificationView.Actor(actor.id(), actor.username(),
                            actor.displayName(), actor.avatarUrl()),
                    json.readValue(row.payload(), PAYLOAD), row.readAt() != null, row.createdAt().toInstant());
        }).toList();
        return new NotificationView.Page(items, hasMore);
    }

    @Transactional(readOnly = true)
    public long unreadCount(UUID recipientId) {
        return store.unreadCount(recipientId);
    }

    @Transactional
    public void markRead(UUID id, UUID recipientId) {
        if (!store.markRead(id, recipientId, clock.instant())) {
            throw new NotFoundException("Notification not found.");
        }
    }

    @Transactional
    public void markAllRead(UUID recipientId) {
        store.markAllRead(recipientId, clock.instant());
    }
}
