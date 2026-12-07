package com.collabze.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.collabze.skill.SkillService;
import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import com.collabze.support.TestUsers;
import com.collabze.support.TestUsers.SignedInUser;
import com.jayway.jsonpath.JsonPath;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.awaitility.core.ThrowingRunnable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class NotificationActivityTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String NOTE = "I have built two Spring Boot APIs and can give this 6 hours a week.";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    SkillService skills;

    @Autowired
    JdbcClient jdbc;

    SignedInUser owner;
    SignedInUser arjun;
    SignedInUser meera;

    @BeforeEach
    void setUp() {
        TestUsers users = new TestUsers(mvc, mailer);
        owner = users.signUp();
        arjun = users.signUp();
        meera = users.signUp();
    }

    @Test
    void applyingAndDecidingNotifyTheOtherSide() {
        Idea idea = postIdea();
        String first = id(apply(arjun, idea.id(), idea.backendRole()));
        eventually(() -> assertThat(unread(owner)).isEqualTo(1));
        String second = id(apply(meera, idea.id(), idea.designRole()));

        eventually(() -> assertThat(unread(owner)).isEqualTo(2));
        MvcTestResult inbox = get("/api/v1/me/notifications", owner);
        assertThat(inbox).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("APPLICATION_RECEIVED"))
                .hasPathSatisfying("$.items[0].actor.username", v -> assertThat(v).isEqualTo(meera.username()))
                .hasPathSatisfying("$.items[0].payload.roleTitle", v -> assertThat(v).isEqualTo("Designer"))
                .hasPathSatisfying("$.items[0].payload.ideaTitle", v -> assertThat(v).isEqualTo("Habit garden"))
                .hasPathSatisfying("$.items[1].actor.username", v -> assertThat(v).isEqualTo(arjun.username()))
                .hasPathSatisfying("$.items[0].read", v -> assertThat(v).isEqualTo(false))
                .hasPathSatisfying("$.hasMore", v -> assertThat(v).isEqualTo(false));
        assertThat(TestUsers.bodyOf(inbox)).doesNotContain(arjun.email());

        assertThat(post("/api/v1/applications/" + first + "/accept", owner, null)).hasStatusOk();
        assertThat(post("/api/v1/applications/" + second + "/reject", owner, null)).hasStatusOk();

        eventually(() -> assertThat(get("/api/v1/me/notifications", arjun)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("APPLICATION_ACCEPTED"))
                .hasPathSatisfying("$.items[0].payload.teamId", v -> assertThat(v).isNotNull()));
        eventually(() -> assertThat(get("/api/v1/me/notifications", meera)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("APPLICATION_DECLINED"))
                .doesNotHavePath("$.items[0].payload.teamId"));
        // The owner accepted arjun themselves: no "joined" notification for them.
        settled();
        assertThat(unread(owner)).isEqualTo(2);
    }

    @Test
    void onlyTheRecipientCanReadOrMarkANotification() {
        Idea idea = postIdea();
        apply(arjun, idea.id(), idea.backendRole());
        apply(meera, idea.id(), idea.designRole());
        eventually(() -> assertThat(unread(owner)).isEqualTo(2));
        String newest = JsonPath.read(TestUsers.bodyOf(get("/api/v1/me/notifications", owner)), "$.items[0].id");

        assertThat(post("/api/v1/me/notifications/" + newest + "/read", arjun, null))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(get("/api/v1/me/notifications", arjun)).bodyJson()
                .hasPathSatisfying("$.items", v -> assertThat(v).asList().isEmpty());

        assertThat(post("/api/v1/me/notifications/" + newest + "/read", owner, null))
                .hasStatus(HttpStatus.NO_CONTENT);
        assertThat(post("/api/v1/me/notifications/" + newest + "/read", owner, null))
                .hasStatus(HttpStatus.NO_CONTENT);
        assertThat(unread(owner)).isEqualTo(1);
        assertThat(post("/api/v1/me/notifications/read-all", owner, null)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(unread(owner)).isZero();
        assertThat(get("/api/v1/me/notifications", owner)).bodyJson()
                .hasPathSatisfying("$.items[*].read", v -> assertThat(v).asList().containsOnly(true));
        assertThat(mvc.get().uri("/api/v1/me/notifications/unread-count").exchange())
                .hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void theListPagesByKeysetAndIgnoresSomeoneElsesCursor() {
        OffsetDateTime start = OffsetDateTime.of(2026, 12, 1, 9, 0, 0, 0, ZoneOffset.UTC);
        for (int i = 0; i < 25; i++) {
            jdbc.sql("""
                    insert into notifications (id, recipient_id, type, payload, created_at)
                    values (:id, :recipient, 'IDEA_SHIPPED', cast(:payload as jsonb), :at)""")
                    .param("id", UUID.randomUUID()).param("recipient", arjun.id())
                    .param("payload", "{\"ideaTitle\": \"Idea " + i + "\"}").param("at", start.plusMinutes(i))
                    .update();
        }

        MvcTestResult first = get("/api/v1/me/notifications", arjun);
        assertThat(first).bodyJson()
                .hasPathSatisfying("$.items.length()", v -> assertThat(v).isEqualTo(20))
                .hasPathSatisfying("$.items[0].payload.ideaTitle", v -> assertThat(v).isEqualTo("Idea 24"))
                .hasPathSatisfying("$.hasMore", v -> assertThat(v).isEqualTo(true));
        String last = JsonPath.read(TestUsers.bodyOf(first), "$.items[19].id");
        assertThat(get("/api/v1/me/notifications?before=" + last, arjun)).bodyJson()
                .hasPathSatisfying("$.items.length()", v -> assertThat(v).isEqualTo(5))
                .hasPathSatisfying("$.items[0].payload.ideaTitle", v -> assertThat(v).isEqualTo("Idea 4"))
                .hasPathSatisfying("$.hasMore", v -> assertThat(v).isEqualTo(false));
        assertThat(get("/api/v1/me/notifications?before=" + last, meera)).bodyJson()
                .hasPathSatisfying("$.items", v -> assertThat(v).asList().isEmpty());
    }

    @Test
    void teamChangesReachTheMembersAndTheActivityLog() {
        Idea idea = postIdea();
        accept(apply(arjun, idea.id(), idea.backendRole()));
        String teamId = teamOf(arjun);
        eventually(() -> assertThat(activityTypes(teamId)).containsExactly("MEMBER_JOINED"));
        accept(apply(meera, idea.id(), idea.designRole()));

        eventually(() -> assertThat(get("/api/v1/me/notifications", arjun)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("MEMBER_JOINED"))
                .hasPathSatisfying("$.items[0].actor.username", v -> assertThat(v).isEqualTo(meera.username())));
        eventually(() -> assertThat(activityTypes(teamId)).hasSize(2));

        assertThat(post("/api/v1/teams/" + teamId + "/leave", meera, null)).hasStatus(HttpStatus.NO_CONTENT);
        eventually(() -> assertThat(get("/api/v1/me/notifications", owner)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("MEMBER_LEFT"))
                .hasPathSatisfying("$.items[0].payload.roleTitle", v -> assertThat(v).isEqualTo("Designer")));
        eventually(() -> assertThat(activityTypes(teamId)).hasSize(3));

        assertThat(mvc.delete().uri("/api/v1/teams/" + teamId + "/members/" + arjun.id())
                .header(HttpHeaders.AUTHORIZATION, owner.bearer()).exchange()).hasStatus(HttpStatus.NO_CONTENT);
        eventually(() -> assertThat(get("/api/v1/me/notifications", arjun)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("REMOVED_FROM_TEAM"))
                .hasPathSatisfying("$.items[0].actor.username", v -> assertThat(v).isEqualTo(owner.username())));

        eventually(() -> assertThat(get("/api/v1/teams/" + teamId + "/activity", owner)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.items[*].type", v -> assertThat(v).asList().containsExactly(
                        "MEMBER_REMOVED", "MEMBER_LEFT", "MEMBER_JOINED", "MEMBER_JOINED"))
                .hasPathSatisfying("$.items[0].subject.username", v -> assertThat(v).isEqualTo(arjun.username()))
                .hasPathSatisfying("$.items[0].actor.username", v -> assertThat(v).isEqualTo(owner.username())));
        // Former members and outsiders cannot read the log.
        assertThat(get("/api/v1/teams/" + teamId + "/activity", arjun)).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void theOwnerCanHandTheIdeaAndTeamToAMember() {
        Idea idea = postIdea();
        accept(apply(arjun, idea.id(), idea.backendRole()));
        String teamId = teamOf(arjun);
        eventually(() -> assertThat(activityTypes(teamId)).containsExactly("MEMBER_JOINED"));
        String pending = id(apply(meera, idea.id(), idea.designRole()));

        assertThat(post("/api/v1/teams/" + teamId + "/owner", arjun, Map.of("memberId", owner.id())))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(post("/api/v1/teams/" + teamId + "/owner", owner, Map.of("memberId", meera.id())))
                .hasStatus(HttpStatus.NOT_FOUND);

        assertThat(post("/api/v1/teams/" + teamId + "/owner", owner, Map.of("memberId", arjun.id())))
                .hasStatusOk().bodyJson()
                .hasPathSatisfying("$.viewer.isOwner", v -> assertThat(v).isEqualTo(false));

        assertThat(get("/api/v1/ideas/" + idea.id(), arjun)).bodyJson()
                .hasPathSatisfying("$.viewer.isOwner", v -> assertThat(v).isEqualTo(true))
                .hasPathSatisfying("$.owner.username", v -> assertThat(v).isEqualTo(arjun.username()))
                .hasPathSatisfying("$.owner.role", v -> assertThat(v).isEqualTo("Backend developer"))
                .hasPathSatisfying("$.owner.strengths[*].slug", v -> assertThat(v).asList()
                        .containsExactly("spring-boot"));
        assertThat(get("/api/v1/ideas/" + idea.id(), owner)).bodyJson()
                .hasPathSatisfying("$.viewer.isOwner", v -> assertThat(v).isEqualTo(false))
                .hasPathSatisfying("$.viewer.isMember", v -> assertThat(v).isEqualTo(true));
        // Pending applications now go to the new owner.
        assertThat(get("/api/v1/ideas/" + idea.id() + "/applications", owner)).hasStatus(HttpStatus.NOT_FOUND);
        eventually(() -> assertThat(get("/api/v1/me/notifications", arjun)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("OWNERSHIP_RECEIVED")));
        eventually(() -> assertThat(activityTypes(teamId)).hasSize(2));
        assertThat(post("/api/v1/applications/" + pending + "/accept", arjun, null)).hasStatusOk();

        eventually(() -> assertThat(get("/api/v1/teams/" + teamId + "/activity", owner)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("MEMBER_JOINED"))
                .hasPathSatisfying("$.items[1].type", v -> assertThat(v).isEqualTo("OWNERSHIP_TRANSFERRED"))
                .hasPathSatisfying("$.items[1].subject.username", v -> assertThat(v).isEqualTo(arjun.username())));
        // The former owner is an ordinary member now and may leave.
        assertThat(post("/api/v1/teams/" + teamId + "/leave", owner, null)).hasStatus(HttpStatus.NO_CONTENT);
    }

    @Test
    void shippingTellsTheTeamAndRecruitingMovesOnlyReachTheLog() {
        Idea idea = postIdea();
        accept(apply(arjun, idea.id(), idea.backendRole()));
        String teamId = teamOf(arjun);
        eventually(() -> assertThat(unread(arjun)).isEqualTo(1));  // accepted

        assertThat(post("/api/v1/ideas/" + idea.id() + "/status", owner, Map.of("status", "IN_PROGRESS")))
                .hasStatusOk();
        settled();
        assertThat(unread(arjun)).isEqualTo(1);
        assertThat(post("/api/v1/ideas/" + idea.id() + "/status", owner, Map.of("status", "SHIPPED")))
                .hasStatusOk();

        eventually(() -> assertThat(get("/api/v1/me/notifications", arjun)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("IDEA_SHIPPED"))
                .hasPathSatisfying("$.items[0].payload.teamId", v -> assertThat(v).isEqualTo(teamId)));
        eventually(() -> assertThat(get("/api/v1/teams/" + teamId + "/activity", arjun)).bodyJson()
                .hasPathSatisfying("$.items[0].payload.to", v -> assertThat(v).isEqualTo("SHIPPED"))
                .hasPathSatisfying("$.items[1].payload.to", v -> assertThat(v).isEqualTo("IN_PROGRESS")));
        // The owner did it, so only the application they received is on their list.
        assertThat(get("/api/v1/me/notifications", owner)).bodyJson()
                .hasPathSatisfying("$.items[*].type", v -> assertThat(v).asList()
                        .containsExactly("APPLICATION_RECEIVED"));
    }

    // --- helpers ---

    /** Module listeners run asynchronously after commit; wait for their result. */
    static void eventually(ThrowingRunnable assertion) {
        await().atMost(Duration.ofSeconds(20)).pollInterval(Duration.ofMillis(200)).untilAsserted(assertion);
    }

    /** Every module listener has finished: finished publications are deleted (completion-mode: delete). */
    void settled() {
        eventually(() -> assertThat(jdbc.sql("select count(*) from event_publication").query(Long.class).single())
                .isZero());
    }

    List<String> activityTypes(String teamId) {
        return JsonPath.read(TestUsers.bodyOf(get("/api/v1/teams/" + teamId + "/activity", owner)), "$.items[*].type");
    }

    record Idea(String id, String backendRole, String designRole) {
    }

    String skill(String slug) {
        return skills.findBySlugs(List.of(slug)).getFirst().id().toString();
    }

    Map<String, Object> role(String title, int slots, String skillSlug) {
        Map<String, Object> role = new HashMap<>();
        role.put("title", title);
        role.put("slots", slots);
        role.put("skillIds", List.of(skill(skillSlug)));
        return role;
    }

    Idea postIdea() {
        Map<String, Object> idea = new HashMap<>();
        idea.put("title", "Habit garden");
        idea.put("summary", "Daily habits that grow a garden while you keep your streaks.");
        idea.put("details", "Members only.");
        idea.put("stage", "IDEA");
        idea.put("ownerRole", "Frontend developer");
        idea.put("ownerSkillIds", List.of(skill("react")));
        idea.put("roles", List.of(role("Backend developer", 1, "spring-boot"), role("Designer", 2, "figma")));
        idea.put("stackSkillIds", List.of());
        idea.put("hoursPerWeek", 6);
        idea.put("durationWeeks", 8);
        MvcTestResult created = post("/api/v1/ideas", owner, idea);
        assertThat(created).hasStatus(HttpStatus.CREATED);
        String body = TestUsers.bodyOf(created);
        return new Idea(JsonPath.read(body, "$.id"), JsonPath.read(body, "$.roles[0].id"),
                JsonPath.read(body, "$.roles[1].id"));
    }

    MvcTestResult apply(SignedInUser who, String ideaId, String roleId) {
        MvcTestResult result = post("/api/v1/ideas/" + ideaId + "/applications", who,
                Map.of("roleId", roleId, "message", NOTE));
        assertThat(result).hasStatus(HttpStatus.CREATED);
        return result;
    }

    void accept(MvcTestResult application) {
        assertThat(post("/api/v1/applications/" + id(application) + "/accept", owner, null)).hasStatusOk();
    }

    String teamOf(SignedInUser member) {
        return JsonPath.read(TestUsers.bodyOf(get("/api/v1/me/teams", member)), "$[0].id");
    }

    long unread(SignedInUser user) {
        Number count = JsonPath.read(TestUsers.bodyOf(get("/api/v1/me/notifications/unread-count", user)), "$.count");
        return count.longValue();
    }

    static String id(MvcTestResult result) {
        return JsonPath.read(TestUsers.bodyOf(result), "$.id");
    }

    MvcTestResult post(String uri, SignedInUser user, Object body) {
        var request = mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer());
        return body == null ? request.exchange()
                : request.contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body)).exchange();
    }

    MvcTestResult get(String uri, SignedInUser user) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer()).exchange();
    }
}
