package com.collabze.notification;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * SQL for notifications. Plain JDBC because the payload is JSONB, the list pages by keyset and "mark all read" is
 * one statement.
 */
@Repository
class NotificationStore {

    private final JdbcClient jdbc;

    NotificationStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Row(UUID id, UUID actorId, String type, String payload, OffsetDateTime readAt, OffsetDateTime createdAt) {
    }

    /** @return the new notification's id for each recipient */
    java.util.Map<UUID, UUID> insert(Collection<UUID> recipientIds, UUID actorId, NotificationType type,
            String payloadJson, Instant now) {
        java.util.Map<UUID, UUID> ids = new java.util.LinkedHashMap<>();
        for (UUID recipientId : recipientIds) {
            UUID id = UUID.randomUUID();
            ids.put(recipientId, id);
            jdbc.sql("""
                    insert into notifications (id, recipient_id, actor_id, type, payload, created_at)
                    values (:id, :recipientId, :actorId, :type, cast(:payload as jsonb), :now)""")
                    .param("id", id).param("recipientId", recipientId).param("actorId", actorId)
                    .param("type", type.name()).param("payload", payloadJson).param("now", utc(now))
                    .update();
        }
        return ids;
    }

    /**
     * Newest first. With {@code beforeId}, only rows older than that one (ties broken by id); an id that is not the
     * recipient's matches nothing, so it cannot be used to probe someone else's list.
     */
    List<Row> page(UUID recipientId, UUID beforeId, int limit) {
        String cursor = beforeId == null ? "" : """

                   and (n.created_at, n.id) < (select b.created_at, b.id from notifications b
                                                where b.id = :beforeId and b.recipient_id = :recipientId)
                """;
        var spec = jdbc.sql("""
                select n.id, n.actor_id, n.type, n.payload::text as payload, n.read_at, n.created_at
                  from notifications n
                 where n.recipient_id = :recipientId""" + cursor + """

                 order by n.created_at desc, n.id desc
                 limit :limit""")
                .param("recipientId", recipientId).param("limit", limit);
        if (beforeId != null) {
            spec = spec.param("beforeId", beforeId);
        }
        return spec.query(Row.class).list();
    }

    long unreadCount(UUID recipientId) {
        return jdbc.sql("select count(*) from notifications where recipient_id = :recipientId and read_at is null")
                .param("recipientId", recipientId).query(Long.class).single();
    }

    /** @return false if there is no such notification for this recipient */
    boolean markRead(UUID id, UUID recipientId, Instant now) {
        int matched = jdbc.sql("""
                update notifications set read_at = coalesce(read_at, :now)
                 where id = :id and recipient_id = :recipientId""")
                .param("id", id).param("recipientId", recipientId).param("now", utc(now)).update();
        return matched == 1;
    }

    void markAllRead(UUID recipientId, Instant now) {
        jdbc.sql("update notifications set read_at = :now where recipient_id = :recipientId and read_at is null")
                .param("recipientId", recipientId).param("now", utc(now)).update();
    }

    /** The Postgres driver binds OffsetDateTime to timestamptz, but not Instant. */
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
