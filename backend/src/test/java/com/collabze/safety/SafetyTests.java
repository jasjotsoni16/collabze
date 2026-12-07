package com.collabze.safety;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.skill.SkillService;
import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import com.collabze.support.TeamFixtures;
import com.collabze.support.TestUsers;
import com.collabze.support.TestUsers.SignedInUser;
import com.jayway.jsonpath.JsonPath;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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
class SafetyTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    SkillService skills;

    @Autowired
    JdbcClient jdbc;

    TestUsers users;
    SignedInUser riya;
    SignedInUser arjun;

    @BeforeEach
    void setUp() {
        users = new TestUsers(mvc, mailer);
        riya = users.signUp();
        arjun = users.signUp();
    }

    @Test
    void peopleReportIdeasPeopleAndMessagesTheyCanSeeOnce() {
        String[] idea = postIdea(riya);
        assertThat(report(arjun, "IDEA", idea[0], "SPAM", "  Same post three times today.  "))
                .hasStatus(HttpStatus.ACCEPTED);
        // Again: accepted, still one report.
        assertThat(report(arjun, "IDEA", idea[0], "SCAM", null)).hasStatus(HttpStatus.ACCEPTED);
        assertThat(report(arjun, "USER", riya.id().toString(), "HARASSMENT", null)).hasStatus(HttpStatus.ACCEPTED);

        List<Map<String, Object>> rows = jdbc.sql("""
                select target_type, reason, details, status from reports where reporter_id = :me order by target_type""")
                .param("me", arjun.id()).query().listOfRows();
        assertThat(rows).hasSize(2);
        assertThat(rows.get(0)).containsEntry("target_type", "IDEA").containsEntry("reason", "SPAM")
                .containsEntry("details", "Same post three times today.").containsEntry("status", "OPEN");
        assertThat(rows.get(1)).containsEntry("target_type", "USER");

        // Messages: only members of the team can report them.
        SignedInUser meera = users.signUp();
        String teamId = new TeamFixtures(mvc, skills).team(riya, meera);
        String message = JsonPath.read(TestUsers.bodyOf(post("/api/v1/teams/" + teamId + "/messages", riya,
                Map.of("body", "Buy followers at example.test"))), "$.id");
        assertThat(report(arjun, "MESSAGE", message, "SPAM", null)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(report(meera, "MESSAGE", message, "SPAM", null)).hasStatus(HttpStatus.ACCEPTED);
    }

    @Test
    void reportsAreCheckedBeforeTheyAreKept() {
        String[] idea = postIdea(riya);
        assertThat(report(riya, "IDEA", idea[0], "SPAM", null)).hasStatus(HttpStatus.CONFLICT).bodyJson()
                .extractingPath("$.code").isEqualTo("own_content");
        assertThat(report(arjun, "IDEA", UUID.randomUUID().toString(), "SPAM", null))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(report(arjun, "USER", UUID.randomUUID().toString(), "SPAM", null))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(report(arjun, "IDEA", idea[0], null, null)).hasStatus(HttpStatus.BAD_REQUEST).bodyJson()
                .extractingPath("$.errors[0].field").isEqualTo("reason");
        assertThat(report(arjun, "IDEA", idea[0], "SPAM", "x".repeat(1001))).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(jdbc.sql("select count(*) from reports").query(Long.class).single()).isZero();
    }

    @Test
    void blockedPeopleCannotApplyToEachOthersIdeasUntilUnblocked() {
        String[] riyasIdea = postIdea(riya);
        String[] arjunsIdea = postIdea(arjun);

        assertThat(put("/api/v1/me/blocks/" + arjun.id(), riya)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(put("/api/v1/me/blocks/" + arjun.id(), riya)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(get("/api/v1/me/blocks", riya)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$[*].username", v -> assertThat(v).asList().containsExactly(arjun.username()));
        // The blocked person is not told; their own list is empty.
        assertThat(get("/api/v1/me/blocks", arjun)).bodyJson()
                .hasPathSatisfying("$", v -> assertThat(v).asList().isEmpty());

        assertThat(apply(arjun, riyasIdea)).hasStatus(HttpStatus.CONFLICT).bodyJson()
                .extractingPath("$.code").isEqualTo("blocked");
        assertThat(TestUsers.bodyOf(apply(arjun, riyasIdea))).doesNotContainIgnoringCase("block ");
        // Both directions.
        assertThat(apply(riya, arjunsIdea)).hasStatus(HttpStatus.CONFLICT).bodyJson()
                .extractingPath("$.code").isEqualTo("blocked");

        assertThat(delete("/api/v1/me/blocks/" + arjun.id(), riya)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(apply(arjun, riyasIdea)).hasStatus(HttpStatus.CREATED);

        assertThat(put("/api/v1/me/blocks/" + riya.id(), riya)).hasStatus(HttpStatus.CONFLICT).bodyJson()
                .extractingPath("$.code").isEqualTo("self_block");
        assertThat(put("/api/v1/me/blocks/" + UUID.randomUUID(), riya)).hasStatus(HttpStatus.NOT_FOUND);
    }

    // --- helpers ---

    /** An open idea with one open role; returns {ideaId, roleId}. */
    String[] postIdea(SignedInUser owner) {
        Map<String, Object> role = new HashMap<>();
        role.put("title", "Developer");
        role.put("slots", 2);
        role.put("skillIds", List.of(skill("java")));
        Map<String, Object> idea = new HashMap<>();
        idea.put("title", "Safety fixture");
        idea.put("summary", "An idea that exists so a test has something to report or apply to.");
        idea.put("details", "");
        idea.put("stage", "IDEA");
        idea.put("ownerRole", "Lead");
        idea.put("ownerSkillIds", List.of(skill("react")));
        idea.put("roles", List.of(role));
        idea.put("stackSkillIds", List.of());
        idea.put("hoursPerWeek", 5);
        idea.put("durationWeeks", 4);
        MvcTestResult created = post("/api/v1/ideas", owner, idea);
        assertThat(created).hasStatus(HttpStatus.CREATED);
        String body = TestUsers.bodyOf(created);
        return new String[] {JsonPath.read(body, "$.id"), JsonPath.read(body, "$.roles[0].id")};
    }

    MvcTestResult apply(SignedInUser user, String[] idea) {
        return post("/api/v1/ideas/" + idea[0] + "/applications", user,
                Map.of("roleId", idea[1], "message", "I would like to help build this over the next few weeks."));
    }

    MvcTestResult report(SignedInUser user, String type, String targetId, String reason, String details) {
        Map<String, Object> body = new HashMap<>();
        body.put("targetType", type);
        body.put("targetId", targetId);
        body.put("reason", reason);
        body.put("details", details);
        return post("/api/v1/reports", user, body);
    }

    String skill(String slug) {
        return skills.findBySlugs(List.of(slug)).getFirst().id().toString();
    }

    MvcTestResult post(String uri, SignedInUser user, Object body) {
        return mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer())
                .contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body)).exchange();
    }

    MvcTestResult put(String uri, SignedInUser user) {
        return mvc.put().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer()).exchange();
    }

    MvcTestResult delete(String uri, SignedInUser user) {
        return mvc.delete().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer()).exchange();
    }

    MvcTestResult get(String uri, SignedInUser user) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer()).exchange();
    }
}
