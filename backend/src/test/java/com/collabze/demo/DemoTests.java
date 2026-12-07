package com.collabze.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.collabze.support.IntegrationTest;
import com.jayway.jsonpath.JsonPath;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class DemoTests {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    DemoSeeder seeder;

    @Autowired
    JdbcClient jdbc;

    @Test
    void theDemoIsSeededOnceThroughTheRealRulesAndVisitorsCanSignInToTheSharedAccount() {
        assertThat(mvc.post().uri("/api/v1/auth/demo").exchange())
                .hasStatus(HttpStatus.NOT_FOUND).bodyJson().extractingPath("$.code").isEqualTo("demo_unavailable");

        assertThat(seeder.seed()).isTrue();
        assertThat(seeder.seed()).isFalse();

        MvcTestResult signedIn = mvc.post().uri("/api/v1/auth/demo").exchange();
        assertThat(signedIn).hasStatusOk();
        assertThat(signedIn.getResponse().getHeader(HttpHeaders.SET_COOKIE)).contains("collabze_rt=");
        assertThat(signedIn).bodyJson().extractingPath("$.user.username").isEqualTo("demo");
        assertThat(signedIn).bodyJson().extractingPath("$.user.demo").isEqualTo(true);
        assertThat(signedIn).bodyJson().extractingPath("$.user.onboarded").isEqualTo(true);
        String bearer = "Bearer " + JsonPath.read(body(signedIn), "$.accessToken");

        // The shared account: one team in progress with chat and a board, one idea with an application to answer.
        String teams = body(mvc.get().uri("/api/v1/me/teams").header(HttpHeaders.AUTHORIZATION, bearer).exchange());
        List<String> teamIds = JsonPath.read(teams, "$[*].id");
        assertThat(teamIds).hasSize(1);
        String teamId = teamIds.getFirst();
        List<Object> board = JsonPath.read(body(mvc.get().uri("/api/v1/teams/" + teamId + "/tasks")
                .header(HttpHeaders.AUTHORIZATION, bearer).exchange()), "$");
        assertThat(board).hasSize(6);
        List<Object> messages = JsonPath.read(body(mvc.get().uri("/api/v1/teams/" + teamId + "/messages")
                .header(HttpHeaders.AUTHORIZATION, bearer).exchange()), "$.items");
        assertThat(messages).hasSize(6);
        List<String> inbox = JsonPath.read(body(mvc.get().uri("/api/v1/me/inbox")
                .header(HttpHeaders.AUTHORIZATION, bearer).exchange()), "$[?(@.pending > 0)].ideaTitle");
        assertThat(inbox).containsExactly("Recipe Remix");

        // Explore lists the recruiting sample ideas; the shipped project credits both members.
        assertThat(mvc.get().uri("/api/v1/ideas?q=contrast tokens").exchange())
                .bodyJson().extractingPath("$.items[0].title").isEqualTo("Contrast Checker for Design Tokens");
        List<String> projects = JsonPath.read(body(mvc.get().uri("/api/v1/users/diego_alvarez/projects").exchange()),
                "$[*].status");
        assertThat(projects).containsExactly("SHIPPED");

        // Nobody can take the shared account over, or sign in as a sample member.
        assertThat(mvc.post().uri("/api/v1/auth/change-password").header(HttpHeaders.AUTHORIZATION, bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"whatever it is\",\"newPassword\":\"a brand new password\"}")
                .exchange())
                .hasStatus(HttpStatus.FORBIDDEN).bodyJson().extractingPath("$.code").isEqualTo("demo_account");
        Long resetTokens = jdbc.sql("select count(*) from email_tokens").query(Long.class).single();
        assertThat(mvc.post().uri("/api/v1/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"you@demo.collabze.invalid\"}").exchange()).hasStatus(HttpStatus.ACCEPTED);
        assertThat(jdbc.sql("select count(*) from email_tokens").query(Long.class).single()).isEqualTo(resetTokens);

        // Notifications and activity from the seeding are real; let them finish before the tables are emptied.
        // Seeding raises ~40 listener runs; from CI (~200 ms per round trip to Neon) they take a while.
        await().atMost(Duration.ofMinutes(3)).pollInterval(Duration.ofSeconds(1)).untilAsserted(() -> assertThat(
                jdbc.sql("select count(*) from event_publication where completion_date is null")
                        .query(Long.class).single()).isZero());
        assertThat(jdbc.sql("select count(*) from notifications n join users u on u.id = n.recipient_id "
                + "where u.username = 'demo'").query(Long.class).single()).isPositive();
    }

    private static String body(MvcTestResult result) {
        try {
            return result.getResponse().getContentAsString();
        } catch (java.io.UnsupportedEncodingException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
