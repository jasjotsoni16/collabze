package com.collabze.activity;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** SQL for the activity log. Plain JDBC for the JSONB payload and keyset paging. */
@Repository
class ActivityStore {

    private final JdbcClient jdbc;

    ActivityStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Row(UUID id, UUID actorId, String type, String payload, OffsetDateTime createdAt) {
    }

    void insert(UUID teamId, UUID actorId, ActivityType type, String payloadJson, Instant now) {
        jdbc.sql("""
                insert into activity_events (id, team_id, actor_id, type, payload, created_at)
                values (:id, :teamId, :actorId, :type, cast(:payload as jsonb), :now)""")
                .param("id", UUID.randomUUID()).param("teamId", teamId).param("actorId", actorId)
                .param("type", type.name()).param("payload", payloadJson)
                .param("now", now.atOffset(ZoneOffset.UTC))
                .update();
    }

    /** Newest first; {@code beforeId} must belong to the same team or nothing matches. */
    List<Row> page(UUID teamId, UUID beforeId, int limit) {
        String cursor = beforeId == null ? "" : """

                   and (a.created_at, a.id) < (select b.created_at, b.id from activity_events b
                                                where b.id = :beforeId and b.team_id = :teamId)
                """;
        var spec = jdbc.sql("""
                select a.id, a.actor_id, a.type, a.payload::text as payload, a.created_at
                  from activity_events a
                 where a.team_id = :teamId""" + cursor + """

                 order by a.created_at desc, a.id desc
                 limit :limit""")
                .param("teamId", teamId).param("limit", limit);
        if (beforeId != null) {
            spec = spec.param("beforeId", beforeId);
        }
        return spec.query(Row.class).list();
    }
}
