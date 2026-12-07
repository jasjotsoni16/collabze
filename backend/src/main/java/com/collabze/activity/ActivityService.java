package com.collabze.activity;

import com.collabze.team.TeamAccessService;
import com.collabze.user.UserService;
import com.collabze.user.UserService.Member;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** A team's shared activity log: written by this module's listeners, read by the team's members. */
@Service
public class ActivityService {

    static final int PAGE_SIZE = 30;
    private static final TypeReference<Map<String, Object>> PAYLOAD = new TypeReference<>() {
    };

    private final ActivityStore store;
    private final TeamAccessService access;
    private final UserService users;
    private final JsonMapper json;
    private final Clock clock;

    ActivityService(ActivityStore store, TeamAccessService access, UserService users, JsonMapper json, Clock clock) {
        this.store = store;
        this.access = access;
        this.users = users;
        this.json = json;
        this.clock = clock;
    }

    @Transactional
    void record(UUID teamId, UUID actorId, ActivityType type, Map<String, Object> payload) {
        record(teamId, actorId, type, payload, clock.instant());
    }

    /** @param at when it happened (listeners run later and in any order, so events carry their own time) */
    @Transactional
    void record(UUID teamId, UUID actorId, ActivityType type, Map<String, Object> payload, Instant at) {
        store.insert(teamId, actorId, type, json.writeValueAsString(payload), at);
    }

    /** Members only; anyone else gets 404. */
    @Transactional(readOnly = true)
    public ActivityView.Page feed(UUID teamId, UUID viewerId, UUID beforeId) {
        access.requireMember(teamId, viewerId);
        List<ActivityStore.Row> rows = store.page(teamId, beforeId, PAGE_SIZE + 1);
        boolean hasMore = rows.size() > PAGE_SIZE;
        List<ActivityStore.Row> page = hasMore ? rows.subList(0, PAGE_SIZE) : rows;
        List<Map<String, Object>> payloads = page.stream().map(row -> json.readValue(row.payload(), PAYLOAD)).toList();
        Map<UUID, Member> people = users.members(Stream.concat(
                        page.stream().map(ActivityStore.Row::actorId),
                        payloads.stream().map(ActivityService::subjectId))
                .filter(Objects::nonNull).distinct().toList());
        List<ActivityView> items = new java.util.ArrayList<>();
        for (int i = 0; i < page.size(); i++) {
            ActivityStore.Row row = page.get(i);
            Map<String, Object> payload = payloads.get(i);
            items.add(new ActivityView(row.id(), ActivityType.valueOf(row.type()), person(people, row.actorId()),
                    person(people, subjectId(payload)), payload, row.createdAt().toInstant()));
        }
        return new ActivityView.Page(items, hasMore);
    }

    private static UUID subjectId(Map<String, Object> payload) {
        return payload.get("subjectId") instanceof String id ? UUID.fromString(id) : null;
    }

    private static ActivityView.Person person(Map<UUID, Member> people, UUID id) {
        Member member = id == null ? null : people.get(id);
        return member == null ? null
                : new ActivityView.Person(member.id(), member.username(), member.displayName(), member.avatarUrl());
    }
}
