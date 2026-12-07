package com.collabze.idea;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Explore's query: full-text search and filters in one SQL statement (no search engine).
 * <p>
 * Built from fixed SQL fragments; every user value is a bind parameter. Returns only ids in result order; the
 * caller loads the ideas. Only recruiting ideas (OPEN, TEAM_FORMING) are listed.
 */
@Component
class IdeaSearch {

    private final JdbcClient jdbc;

    IdeaSearch(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Result(List<UUID> ids, long total) {
    }

    Result search(IdeaQuery query) {
        // Recruiting, with at least one open place left.
        List<String> where = new ArrayList<>(List.of("i.status in ('OPEN', 'TEAM_FORMING')",
                "exists (select 1 from idea_roles open_role where open_role.idea_id = i.id"
                        + " and open_role.filled < open_role.slots)"));
        Map<String, Object> params = new HashMap<>();
        String order = "i.created_at desc, i.id desc";

        if (query.text() != null && !query.text().isBlank()) {
            where.add("i.search_vector @@ websearch_to_tsquery('english', :text)");
            params.put("text", query.text().trim());
            order = "ts_rank(i.search_vector, websearch_to_tsquery('english', :text)) desc, " + order;
        }
        if (query.stage() != null) {
            where.add("i.stage = :stage");
            params.put("stage", query.stage().name());
        }
        if (query.maxHours() != null) {
            where.add("i.hours_per_week <= :maxHours");
            params.put("maxHours", query.maxHours());
        }
        if (query.maxWeeks() != null) {
            where.add("i.duration_weeks <= :maxWeeks");
            params.put("maxWeeks", query.maxWeeks());
        }
        if (query.skillIds() != null && !query.skillIds().isEmpty()) {
            where.add("""
                    (exists (select 1 from idea_roles r join idea_role_skills rs on rs.role_id = r.id
                             where r.idea_id = i.id and rs.skill_id in (:skillIds))
                     or exists (select 1 from idea_skills s
                                where s.idea_id = i.id and s.kind = 'STACK' and s.skill_id in (:skillIds)))""");
            params.put("skillIds", query.skillIds());
        }

        String filter = " from ideas i where " + String.join(" and ", where);
        long total = jdbc.sql("select count(*)" + filter).params(params).query(Long.class).single();
        if (total == 0) {
            return new Result(List.of(), 0);
        }
        params.put("limit", query.size());
        params.put("offset", (long) query.page() * query.size());
        List<UUID> ids = jdbc.sql("select i.id" + filter + " order by " + order + " limit :limit offset :offset")
                .params(params)
                .query(UUID.class)
                .list();
        return new Result(ids, total);
    }
}
