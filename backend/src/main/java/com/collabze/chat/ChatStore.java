package com.collabze.chat;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * SQL for chat. Plain JDBC: history pages by keyset, the read marker is an upsert that only moves forward, and
 * unread counts are one aggregate over all of a member's teams.
 */
@Repository
class ChatStore {

    private final JdbcClient jdbc;

    ChatStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Row(UUID id, UUID teamId, UUID senderId, String body, OffsetDateTime createdAt, OffsetDateTime editedAt,
            OffsetDateTime deletedAt) {
    }

    record UnreadRow(UUID teamId, long count) {
    }

    private static final String COLUMNS = "id, team_id, sender_id, body, created_at, edited_at, deleted_at";

    void insert(UUID id, UUID teamId, UUID senderId, String body, Instant now) {
        jdbc.sql("""
                insert into chat_messages (id, team_id, sender_id, body, created_at)
                values (:id, :teamId, :senderId, :body, :now)""")
                .param("id", id).param("teamId", teamId).param("senderId", senderId).param("body", body)
                .param("now", utc(now)).update();
    }

    Optional<Row> findById(UUID id) {
        return jdbc.sql("select " + COLUMNS + " from chat_messages where id = :id").param("id", id)
                .query(Row.class).optional();
    }

    Optional<Row> find(UUID teamId, UUID id) {
        return jdbc.sql("select " + COLUMNS + " from chat_messages where id = :id and team_id = :teamId")
                .param("id", id).param("teamId", teamId).query(Row.class).optional();
    }

    /** Newest first; {@code beforeId} must be a message of the same team, or nothing matches. */
    List<Row> page(UUID teamId, UUID beforeId, int limit) {
        String cursor = beforeId == null ? "" : """

                   and (created_at, id) < (select b.created_at, b.id from chat_messages b
                                            where b.id = :beforeId and b.team_id = :teamId)
                """;
        var spec = jdbc.sql("select " + COLUMNS + " from chat_messages where team_id = :teamId" + cursor
                        + " order by created_at desc, id desc limit :limit")
                .param("teamId", teamId).param("limit", limit);
        if (beforeId != null) {
            spec = spec.param("beforeId", beforeId);
        }
        return spec.query(Row.class).list();
    }

    void edit(UUID id, String body, Instant now) {
        jdbc.sql("update chat_messages set body = :body, edited_at = :now where id = :id and deleted_at is null")
                .param("id", id).param("body", body).param("now", utc(now)).update();
    }

    void softDelete(UUID id, Instant now) {
        jdbc.sql("update chat_messages set deleted_at = :now where id = :id and deleted_at is null")
                .param("id", id).param("now", utc(now)).update();
    }

    /** Moves the member's read marker forward to {@code at}; never back. */
    void markRead(UUID teamId, UUID userId, Instant at) {
        jdbc.sql("""
                insert into chat_read_state (team_id, user_id, last_read_at) values (:teamId, :userId, :at)
                on conflict (team_id, user_id) do update
                    set last_read_at = greatest(chat_read_state.last_read_at, excluded.last_read_at)""")
                .param("teamId", teamId).param("userId", userId).param("at", utc(at)).update();
    }

    /**
     * Unread messages per team the user is on: from others, not deleted, after the read marker (or after joining,
     * for someone who never opened the chat).
     */
    List<UnreadRow> unread(UUID userId) {
        return jdbc.sql("""
                select m.team_id, count(c.id) as count
                  from team_members m
                  left join chat_read_state r on r.team_id = m.team_id and r.user_id = m.user_id
                  left join chat_messages c
                         on c.team_id = m.team_id
                        and c.deleted_at is null
                        and c.sender_id is distinct from m.user_id
                        and c.created_at > coalesce(r.last_read_at, m.joined_at)
                 where m.user_id = :userId and m.left_at is null
                 group by m.team_id""")
                .param("userId", userId).query(UnreadRow.class).list();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
