package com.collabze.safety;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Plain SQL: two small tables, inserts that must ignore repeats ({@code on conflict do nothing}). */
@Repository
class SafetyStore {

    record BlockRow(UUID blockedId, OffsetDateTime createdAt) {
    }

    private final JdbcClient jdbc;

    SafetyStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** @return false if this person already reported this target */
    boolean insertReport(UUID reporterId, ReportTarget target, UUID targetId, ReportReason reason, String details,
            Instant now) {
        return jdbc.sql("""
                insert into reports (id, reporter_id, target_type, target_id, reason, details, created_at)
                values (:id, :reporter, :type, :target, :reason, :details, :now)
                on conflict on constraint reports_once do nothing""")
                .param("id", UUID.randomUUID()).param("reporter", reporterId).param("type", target.name())
                .param("target", targetId).param("reason", reason.name()).param("details", details)
                .param("now", utc(now)).update() == 1;
    }

    void block(UUID blockerId, UUID blockedId, Instant now) {
        jdbc.sql("""
                insert into user_blocks (blocker_id, blocked_id, created_at) values (:blocker, :blocked, :now)
                on conflict do nothing""")
                .param("blocker", blockerId).param("blocked", blockedId).param("now", utc(now)).update();
    }

    void unblock(UUID blockerId, UUID blockedId) {
        jdbc.sql("delete from user_blocks where blocker_id = :blocker and blocked_id = :blocked")
                .param("blocker", blockerId).param("blocked", blockedId).update();
    }

    boolean blockedEitherWay(UUID a, UUID b) {
        return jdbc.sql("""
                select exists (select 1 from user_blocks
                               where (blocker_id = :a and blocked_id = :b) or (blocker_id = :b and blocked_id = :a))""")
                .param("a", a).param("b", b).query(Boolean.class).single();
    }

    /** Newest first. */
    List<BlockRow> blockedBy(UUID blockerId) {
        return jdbc.sql("""
                select blocked_id, created_at from user_blocks where blocker_id = :blocker order by created_at desc""")
                .param("blocker", blockerId).query(BlockRow.class).list();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
