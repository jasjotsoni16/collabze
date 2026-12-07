package com.collabze.chat;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.skill.SkillService;
import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import com.collabze.support.TeamFixtures;
import com.collabze.support.TestUsers;
import com.collabze.support.TestUsers.SignedInUser;
import com.jayway.jsonpath.JsonPath;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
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
class ChatTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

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
    SignedInUser outsider;
    String teamId;

    @BeforeEach
    void setUp() {
        TestUsers users = new TestUsers(mvc, mailer);
        owner = users.signUp();
        arjun = users.signUp();
        outsider = users.signUp();
        teamId = new TeamFixtures(mvc, skills).team(owner, arjun);
    }

    @Test
    void membersTalkAndSeeTheHistoryNewestFirst() {
        assertThat(send(owner, "  Welcome aboard!  ")).hasStatus(HttpStatus.CREATED).bodyJson()
                .hasPathSatisfying("$.body", v -> assertThat(v).isEqualTo("Welcome aboard!"))
                .hasPathSatisfying("$.sender.username", v -> assertThat(v).isEqualTo(owner.username()));
        assertThat(send(arjun, "Thanks, starting on the API today.")).hasStatus(HttpStatus.CREATED);

        assertThat(get("/api/v1/teams/" + teamId + "/messages", arjun)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.items[*].body", v -> assertThat(v).asList()
                        .containsExactly("Thanks, starting on the API today.", "Welcome aboard!"))
                .hasPathSatisfying("$.hasMore", v -> assertThat(v).isEqualTo(false));
        assertThat(TestUsers.bodyOf(get("/api/v1/teams/" + teamId + "/messages", arjun)))
                .doesNotContain(owner.email());
    }

    @Test
    void outsidersCannotReadOrWrite() {
        send(owner, "Members only");
        assertThat(get("/api/v1/teams/" + teamId + "/messages", outsider)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(send(outsider, "Hello?")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(post("/api/v1/teams/" + teamId + "/messages/read", outsider, null))
                .hasStatus(HttpStatus.NOT_FOUND);
        assertThat(send(owner, "   ")).hasStatus(HttpStatus.BAD_REQUEST).bodyJson()
                .extractingPath("$.errors[0].field").isEqualTo("body");
        assertThat(send(owner, "x".repeat(4001))).hasStatus(HttpStatus.BAD_REQUEST);
    }

    @Test
    void historyPagesBackwardsByKeyset() {
        OffsetDateTime start = OffsetDateTime.of(2026, 12, 1, 9, 0, 0, 0, ZoneOffset.UTC);
        for (int i = 0; i < 55; i++) {
            jdbc.sql("""
                    insert into chat_messages (id, team_id, sender_id, body, created_at)
                    values (:id, :team, :sender, :body, :at)""")
                    .param("id", UUID.randomUUID()).param("team", UUID.fromString(teamId)).param("sender", owner.id())
                    .param("body", "Message " + i).param("at", start.plusMinutes(i)).update();
        }
        MvcTestResult first = get("/api/v1/teams/" + teamId + "/messages", arjun);
        assertThat(first).bodyJson()
                .hasPathSatisfying("$.items.length()", v -> assertThat(v).isEqualTo(50))
                .hasPathSatisfying("$.items[0].body", v -> assertThat(v).isEqualTo("Message 54"))
                .hasPathSatisfying("$.hasMore", v -> assertThat(v).isEqualTo(true));
        String oldest = JsonPath.read(TestUsers.bodyOf(first), "$.items[49].id");
        assertThat(get("/api/v1/teams/" + teamId + "/messages?before=" + oldest, arjun)).bodyJson()
                .hasPathSatisfying("$.items[*].body", v -> assertThat(v).asList()
                        .containsExactly("Message 4", "Message 3", "Message 2", "Message 1", "Message 0"))
                .hasPathSatisfying("$.hasMore", v -> assertThat(v).isEqualTo(false));
    }

    @Test
    void sendersEditTheirOwnMessagesAndOwnersCanDeleteAny() {
        String mine = id(send(arjun, "Draft with a typo"));
        String ownerMessage = id(send(owner, "From the owner"));

        assertThat(patch(mine, owner, "Hijacked")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(patch(mine, arjun, "Draft without a typo")).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.body", v -> assertThat(v).isEqualTo("Draft without a typo"))
                .hasPathSatisfying("$.editedAt", v -> assertThat(v).isNotNull());

        assertThat(delete(ownerMessage, arjun)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(delete(mine, owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(delete(mine, owner)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(patch(mine, arjun, "Back from the dead")).hasStatus(HttpStatus.NOT_FOUND);

        MvcTestResult history = get("/api/v1/teams/" + teamId + "/messages", arjun);
        assertThat(history).bodyJson()
                .hasPathSatisfying("$.items[1].deleted", v -> assertThat(v).isEqualTo(true))
                .hasPathSatisfying("$.items[1].body", v -> assertThat(v).isNull());
        assertThat(TestUsers.bodyOf(history)).doesNotContain("Draft without a typo");

        jdbc.sql("update chat_messages set created_at = created_at - interval '16 minutes' where id = :id")
                .param("id", UUID.fromString(ownerMessage)).update();
        assertThat(patch(ownerMessage, owner, "Too late")).hasStatus(HttpStatus.CONFLICT).bodyJson()
                .extractingPath("$.code").isEqualTo("edit_window_closed");
    }

    @Test
    void unreadCountsFollowTheReadMarker() {
        send(arjun, "My own message never counts");
        send(owner, "One");
        send(owner, "Two");

        assertThat(unread(arjun)).isEqualTo(2);
        // Sending counts as reading everything before it.
        assertThat(unread(owner)).isZero();
        assertThat(post("/api/v1/teams/" + teamId + "/messages/read", arjun, null)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(unread(arjun)).isZero();

        String three = id(send(owner, "Three"));
        assertThat(unread(arjun)).isEqualTo(1);
        delete(three, owner);
        assertThat(unread(arjun)).isZero();
        assertThat(get("/api/v1/me/chat/unread", outsider)).bodyJson()
                .hasPathSatisfying("$", v -> assertThat(v).asList().isEmpty());
    }

    // --- helpers ---

    long unread(SignedInUser user) {
        List<Number> counts = JsonPath.read(TestUsers.bodyOf(get("/api/v1/me/chat/unread", user)),
                "$[?(@.teamId == '" + teamId + "')].count");
        return counts.getFirst().longValue();
    }

    MvcTestResult send(SignedInUser user, String body) {
        return post("/api/v1/teams/" + teamId + "/messages", user, Map.of("body", body));
    }

    MvcTestResult patch(String messageId, SignedInUser user, String body) {
        return mvc.patch().uri("/api/v1/teams/" + teamId + "/messages/" + messageId)
                .header(HttpHeaders.AUTHORIZATION, user.bearer()).contentType(MediaType.APPLICATION_JSON)
                .content(JSON.writeValueAsString(Map.of("body", body))).exchange();
    }

    MvcTestResult delete(String messageId, SignedInUser user) {
        return mvc.delete().uri("/api/v1/teams/" + teamId + "/messages/" + messageId)
                .header(HttpHeaders.AUTHORIZATION, user.bearer()).exchange();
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
