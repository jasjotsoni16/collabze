package com.collabze.team;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * SQL for teams and members. Plain JDBC because joining relies on {@code ON CONFLICT}: two first acceptances may
 * race to create the team, and a member who left may rejoin.
 */
@Repository
class TeamStore {

    private final JdbcClient jdbc;

    TeamStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record MemberRow(UUID teamId, UUID ideaId, UUID userId, UUID roleId, String roleTitle, TeamRole teamRole,
            OffsetDateTime joinedAtUtc, OffsetDateTime lastActiveAtUtc) {

        Instant joinedAt() {
            return joinedAtUtc.toInstant();
        }

        Instant lastActiveAt() {
            return lastActiveAtUtc.toInstant();
        }
    }

    /** The Postgres driver binds OffsetDateTime to timestamptz, but not Instant. */
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    record TeamRow(UUID id, UUID ideaId, String name) {
    }

    /** The idea's team, created if it does not exist yet; safe when two requests create it at once. */
    UUID ensureTeam(UUID ideaId, String name, Instant now) {
        jdbc.sql("""
                insert into teams (id, idea_id, name, created_at) values (:id, :ideaId, :name, :now)
                on conflict (idea_id) do nothing""")
                .param("id", UUID.randomUUID()).param("ideaId", ideaId).param("name", name).param("now", utc(now))
                .update();
        return findTeamIdByIdea(ideaId).orElseThrow();
    }

    Optional<UUID> findTeamIdByIdea(UUID ideaId) {
        return jdbc.sql("select id from teams where idea_id = :ideaId").param("ideaId", ideaId)
                .query(UUID.class).optional();
    }

    /** The next task number; the row lock it takes serialises parallel creations until commit. */
    int nextTaskNumber(UUID teamId) {
        return jdbc.sql("update teams set task_seq = task_seq + 1 where id = :id returning task_seq")
                .param("id", teamId).query(Integer.class).single();
    }

    Optional<TeamRow> findTeam(UUID teamId) {
        return jdbc.sql("select id, idea_id, name from teams where id = :id").param("id", teamId)
                .query(TeamRow.class).optional();
    }

    /**
     * Adds a member, or brings back one who left. Does nothing for someone already on the team.
     *
     * @return true if the user joined (or rejoined) now
     */
    boolean join(UUID teamId, UUID userId, UUID roleId, String roleTitle, TeamRole teamRole, Instant now) {
        return jdbc.sql("""
                insert into team_members (team_id, user_id, role_id, role_title, team_role, joined_at, last_active_at)
                values (:teamId, :userId, :roleId, :roleTitle, :teamRole, :now, :now)
                on conflict (team_id, user_id) do update
                    set role_id = excluded.role_id, role_title = excluded.role_title, team_role = excluded.team_role,
                        joined_at = excluded.joined_at, last_active_at = excluded.last_active_at, left_at = null
                    where team_members.left_at is not null""")
                .param("teamId", teamId).param("userId", userId).param("roleId", roleId)
                .param("roleTitle", roleTitle).param("teamRole", teamRole.name()).param("now", utc(now))
                .update() == 1;
    }

    private static final String MEMBER_COLUMNS = """
            m.team_id, t.idea_id, m.user_id, m.role_id, m.role_title, m.team_role,
            m.joined_at as joined_at_utc, m.last_active_at as last_active_at_utc""";

    Optional<MemberRow> activeMember(UUID teamId, UUID userId) {
        return jdbc.sql("select " + MEMBER_COLUMNS + """
                 from team_members m join teams t on t.id = m.team_id
                where m.team_id = :teamId and m.user_id = :userId and m.left_at is null""")
                .param("teamId", teamId).param("userId", userId).query(MemberRow.class).optional();
    }

    boolean isActiveMemberOfIdea(UUID ideaId, UUID userId) {
        return jdbc.sql("""
                select exists (select 1 from team_members m join teams t on t.id = m.team_id
                where t.idea_id = :ideaId and m.user_id = :userId and m.left_at is null)""")
                .param("ideaId", ideaId).param("userId", userId).query(Boolean.class).single();
    }

    List<MemberRow> activeMembers(UUID teamId) {
        return jdbc.sql("select " + MEMBER_COLUMNS + """
                 from team_members m join teams t on t.id = m.team_id
                where m.team_id = :teamId and m.left_at is null
                order by case m.team_role when 'OWNER' then 0 else 1 end, m.joined_at""")
                .param("teamId", teamId).query(MemberRow.class).list();
    }

    /** Teams the user is currently on, most recently joined first. */
    List<MemberRow> membershipsOf(UUID userId) {
        return jdbc.sql("select " + MEMBER_COLUMNS + """
                 from team_members m join teams t on t.id = m.team_id
                where m.user_id = :userId and m.left_at is null
                order by m.joined_at desc""")
                .param("userId", userId).query(MemberRow.class).list();
    }

    int activeMemberCount(UUID teamId) {
        return jdbc.sql("select count(*) from team_members where team_id = :teamId and left_at is null")
                .param("teamId", teamId).query(Integer.class).single();
    }

    /** @return true if the member was active and has now left */
    boolean markLeft(UUID teamId, UUID userId, Instant now) {
        return jdbc.sql("""
                update team_members set left_at = :now
                where team_id = :teamId and user_id = :userId and left_at is null""")
                .param("teamId", teamId).param("userId", userId).param("now", utc(now)).update() == 1;
    }

    void setTeamRole(UUID teamId, UUID userId, TeamRole teamRole) {
        jdbc.sql("update team_members set team_role = :teamRole where team_id = :teamId and user_id = :userId")
                .param("teamRole", teamRole.name()).param("teamId", teamId).param("userId", userId).update();
    }

    /** Records activity, at most once per {@code every} so reading a page does not write each time. */
    void touch(UUID teamId, UUID userId, Instant now, java.time.Duration every) {
        jdbc.sql("""
                update team_members set last_active_at = :now
                where team_id = :teamId and user_id = :userId and left_at is null and last_active_at < :threshold""")
                .param("teamId", teamId).param("userId", userId).param("now", utc(now))
                .param("threshold", utc(now.minus(every))).update();
    }
}
