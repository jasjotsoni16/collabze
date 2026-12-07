package com.collabze.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.skill.SkillService;
import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import com.collabze.support.TestUsers;
import com.collabze.support.TestUsers.SignedInUser;
import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class ApplicationTeamTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String NOTE = "I have built two Spring Boot APIs and can give this 6 hours a week.";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    SkillService skills;

    TestUsers users;
    SignedInUser owner;
    SignedInUser applicant;

    @BeforeEach
    void setUp() {
        users = new TestUsers(mvc, mailer);
        owner = users.signUp();
        applicant = users.signUp();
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

    /** An idea with a one-place backend role and a two-place design role. Returns [ideaId, backendRoleId, designRoleId]. */
    String[] postIdea(SignedInUser by) {
        Map<String, Object> idea = new HashMap<>();
        idea.put("title", "Lecture transcripts");
        idea.put("summary", "Searchable transcripts for recorded lectures.");
        idea.put("details", "Members only: the repo is private.");
        idea.put("stage", "IDEA");
        idea.put("ownerRole", "Frontend developer");
        idea.put("ownerSkillIds", List.of(skill("react")));
        idea.put("roles", List.of(role("Backend developer", 1, "spring-boot"), role("Designer", 2, "figma")));
        idea.put("stackSkillIds", List.of());
        idea.put("hoursPerWeek", 6);
        idea.put("durationWeeks", 8);
        MvcTestResult created = post("/api/v1/ideas", by, idea);
        assertThat(created).hasStatus(HttpStatus.CREATED);
        String body = TestUsers.bodyOf(created);
        return new String[] {JsonPath.read(body, "$.id"), JsonPath.read(body, "$.roles[0].id"),
                JsonPath.read(body, "$.roles[1].id")};
    }

    MvcTestResult post(String uri, SignedInUser user, Object body) {
        var request = mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer());
        return body == null ? request.exchange()
                : request.contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body)).exchange();
    }

    MvcTestResult get(String uri, SignedInUser user) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer()).exchange();
    }

    MvcTestResult apply(SignedInUser who, String ideaId, String roleId) {
        return post("/api/v1/ideas/" + ideaId + "/applications", who, Map.of("roleId", roleId, "message", NOTE));
    }

    String applicationId(MvcTestResult result) {
        return JsonPath.read(TestUsers.bodyOf(result), "$.id");
    }

    static <T> T read(MvcTestResult result, String path) {
        return JsonPath.read(TestUsers.bodyOf(result), path);
    }

    @Nested
    class Applying {

        @Test
        void theOwnerSeesTheApplicantWithTheirMatchingSkills() {
            String[] idea = postIdea(owner);
            assertThat(put("/api/v1/me/skills", applicant, Map.of("skills", List.of(
                    Map.of("skillId", skill("spring-boot"), "level", "ADVANCED"),
                    Map.of("skillId", skill("figma"), "level", "BEGINNER"))))).hasStatusOk();

            MvcTestResult applied = apply(applicant, idea[0], idea[1]);

            assertThat(applied).hasStatus(HttpStatus.CREATED).bodyJson()
                    .hasPathSatisfying("$.status", v -> assertThat(v).isEqualTo("PENDING"))
                    .hasPathSatisfying("$.roleTitle", v -> assertThat(v).isEqualTo("Backend developer"));
            MvcTestResult inbox = get("/api/v1/ideas/" + idea[0] + "/applications", owner);
            assertThat(inbox).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$[0].applicant.username", v -> assertThat(v).isEqualTo(applicant.username()))
                    .hasPathSatisfying("$[0].applicant.matchingSkillIds",
                            v -> assertThat(v).asList().containsExactly(skill("spring-boot")))
                    .hasPathSatisfying("$[0].message", v -> assertThat(v).isEqualTo(NOTE));
            assertThat(TestUsers.bodyOf(inbox)).doesNotContain(applicant.email());
            assertThat(get("/api/v1/me/inbox", owner)).bodyJson()
                    .hasPathSatisfying("$[0].pending", v -> assertThat(v).isEqualTo(1));
            assertThat(get("/api/v1/me/applications", applicant)).bodyJson()
                    .hasPathSatisfying("$[0].ideaTitle", v -> assertThat(v).isEqualTo("Lecture transcripts"));
        }

        @Test
        void applicationsAreCheckedBeforeTheyAreSaved() {
            String[] idea = postIdea(owner);

            assertThat(apply(owner, idea[0], idea[1])).hasStatus(HttpStatus.CONFLICT)
                    .bodyJson().extractingPath("$.code").isEqualTo("own_idea");
            assertThat(post("/api/v1/ideas/" + idea[0] + "/applications", applicant,
                    Map.of("roleId", idea[1], "message", "Hi")))
                    .hasStatus(HttpStatus.BAD_REQUEST).bodyJson().extractingPath("$.errors[0].field").isEqualTo("message");
            assertThat(apply(applicant, idea[0], java.util.UUID.randomUUID().toString()))
                    .hasStatus(HttpStatus.BAD_REQUEST).bodyJson().extractingPath("$.errors[0].field").isEqualTo("roleId");

            assertThat(apply(applicant, idea[0], idea[1])).hasStatus(HttpStatus.CREATED);
            assertThat(apply(applicant, idea[0], idea[2])).hasStatus(HttpStatus.CONFLICT)
                    .bodyJson().extractingPath("$.code").isEqualTo("already_applied");
        }

        @Test
        void aWithdrawnApplicationCanBeReplacedButARejectionIsFinalForThatRole() {
            String[] idea = postIdea(owner);
            String first = applicationId(apply(applicant, idea[0], idea[1]));

            assertThat(post("/api/v1/applications/" + first + "/withdraw", applicant, null)).hasStatusOk()
                    .bodyJson().extractingPath("$.status").isEqualTo("WITHDRAWN");
            String second = applicationId(apply(applicant, idea[0], idea[1]));
            assertThat(post("/api/v1/applications/" + second + "/reject", owner, null)).hasStatusOk()
                    .bodyJson().extractingPath("$.status").isEqualTo("REJECTED");

            assertThat(apply(applicant, idea[0], idea[1])).hasStatus(HttpStatus.CONFLICT)
                    .bodyJson().extractingPath("$.code").isEqualTo("already_rejected");
            assertThat(apply(applicant, idea[0], idea[2])).hasStatus(HttpStatus.CREATED);
            assertThat(post("/api/v1/applications/" + second + "/accept", owner, null))
                    .hasStatus(HttpStatus.CONFLICT).bodyJson().extractingPath("$.code").isEqualTo("not_pending");
        }

        @Test
        void ideasThatStoppedRecruitingTakeNoApplications() {
            String[] idea = postIdea(owner);
            assertThat(post("/api/v1/ideas/" + idea[0] + "/status", owner, Map.of("status", "IN_PROGRESS")))
                    .hasStatusOk();

            assertThat(apply(applicant, idea[0], idea[1])).hasStatus(HttpStatus.CONFLICT)
                    .bodyJson().extractingPath("$.code").isEqualTo("not_recruiting");
            assertThat(post("/api/v1/ideas/" + idea[0] + "/status", owner, Map.of("status", "OPEN")))
                    .hasStatus(HttpStatus.CONFLICT).bodyJson().extractingPath("$.code").isEqualTo("invalid_status_change");
        }
    }

    @Nested
    class Accepting {

        @Test
        void acceptingFillsThePlaceCreatesTheTeamAndOpensTheDetails() {
            String[] idea = postIdea(owner);
            String application = applicationId(apply(applicant, idea[0], idea[1]));

            assertThat(post("/api/v1/applications/" + application + "/accept", owner, null)).hasStatusOk()
                    .bodyJson().extractingPath("$.status").isEqualTo("ACCEPTED");

            assertThat(get("/api/v1/ideas/" + idea[0], applicant)).bodyJson()
                    .hasPathSatisfying("$.status", v -> assertThat(v).isEqualTo("TEAM_FORMING"))
                    .hasPathSatisfying("$.roles[0].filled", v -> assertThat(v).isEqualTo(1))
                    .hasPathSatisfying("$.viewer.isMember", v -> assertThat(v).isEqualTo(true))
                    .hasPathSatisfying("$.details", v -> assertThat(v).isEqualTo("Members only: the repo is private."));
            MvcTestResult teams = get("/api/v1/me/teams", applicant);
            assertThat(teams).bodyJson()
                    .hasPathSatisfying("$[0].roleTitle", v -> assertThat(v).isEqualTo("Backend developer"))
                    .hasPathSatisfying("$[0].memberCount", v -> assertThat(v).isEqualTo(2));
            String teamId = read(teams, "$[0].id");
            assertThat(get("/api/v1/teams/" + teamId, owner)).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.members[*].teamRole", v -> assertThat(v).asList().containsExactly("OWNER", "MEMBER"))
                    .hasPathSatisfying("$.members[1].inactive", v -> assertThat(v).isEqualTo(false))
                    .hasPathSatisfying("$.viewer.isOwner", v -> assertThat(v).isEqualTo(true));
            assertThat(get("/api/v1/me/applications", applicant)).bodyJson()
                    .hasPathSatisfying("$[0].teamId", v -> assertThat(v).isEqualTo(teamId));
            assertThat(mvc.get().uri("/api/v1/users/" + applicant.username() + "/projects")).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$[0].roleTitle", v -> assertThat(v).isEqualTo("Backend developer"));
        }

        @Test
        void aFullRoleTakesNoMoreAndDisappearsFromExploreWhenNothingIsOpen() {
            String[] idea = postIdea(owner);
            SignedInUser second = users.signUp();
            String first = applicationId(apply(applicant, idea[0], idea[1]));
            String late = applicationId(apply(second, idea[0], idea[1]));

            assertThat(post("/api/v1/applications/" + first + "/accept", owner, null)).hasStatusOk();
            assertThat(post("/api/v1/applications/" + late + "/accept", owner, null))
                    .hasStatus(HttpStatus.CONFLICT).bodyJson().extractingPath("$.code").isEqualTo("role_full");
            // The failed accept rolled back: the application is still pending.
            assertThat(get("/api/v1/me/applications", second)).bodyJson()
                    .extractingPath("$[0].status").isEqualTo("PENDING");
            assertThat(apply(users.signUp(), idea[0], idea[1])).hasStatus(HttpStatus.CONFLICT)
                    .bodyJson().extractingPath("$.code").isEqualTo("role_full");
        }

        @Test
        void fiftyParallelAcceptsOnAOnePlaceRoleLetExactlyOnePersonIn() throws Exception {
            String[] idea = postIdea(owner);
            List<String> pending = new ArrayList<>();
            for (int i = 0; i < 50; i++) {
                pending.add(applicationId(apply(users.signUp(), idea[0], idea[1])));
            }

            CountDownLatch start = new CountDownLatch(1);
            List<Future<Integer>> results = new ArrayList<>();
            try (ExecutorService pool = Executors.newFixedThreadPool(16)) {
                for (String id : pending) {
                    results.add(pool.submit(() -> {
                        start.await();
                        return post("/api/v1/applications/" + id + "/accept", owner, null).getResponse().getStatus();
                    }));
                }
                start.countDown();
                List<Integer> statuses = new ArrayList<>();
                for (Future<Integer> result : results) {
                    statuses.add(result.get());
                }
                assertThat(statuses).filteredOn(status -> status == 200).hasSize(1);
                assertThat(statuses).filteredOn(status -> status == 409).hasSize(49);
            }

            assertThat(get("/api/v1/ideas/" + idea[0], owner)).bodyJson()
                    .extractingPath("$.roles[0].filled").isEqualTo(1);
            String teamId = read(get("/api/v1/me/teams", owner), "$[0].id");
            assertThat(get("/api/v1/teams/" + teamId, owner)).bodyJson()
                    .extractingPath("$.members.length()").isEqualTo(2);
        }
    }

    @Nested
    class Teams {

        String[] ideaWithMember() {
            String[] idea = postIdea(owner);
            String application = applicationId(apply(applicant, idea[0], idea[1]));
            assertThat(post("/api/v1/applications/" + application + "/accept", owner, null)).hasStatusOk();
            String teamId = read(get("/api/v1/me/teams", owner), "$[0].id");
            return new String[] {idea[0], idea[1], teamId};
        }

        @Test
        void outsidersGetNotFoundForEverythingPrivate() {
            String[] team = ideaWithMember();
            SignedInUser outsider = users.signUp();
            String application = applicationId(apply(outsider, team[0], postIdeaRoleOfOtherOpenRole(team[0])));

            assertThat(get("/api/v1/teams/" + team[2], outsider)).hasStatus(HttpStatus.NOT_FOUND);
            assertThat(post("/api/v1/teams/" + team[2] + "/leave", outsider, null)).hasStatus(HttpStatus.NOT_FOUND);
            assertThat(mvc.delete().uri("/api/v1/teams/" + team[2] + "/members/" + applicant.id())
                    .header(HttpHeaders.AUTHORIZATION, outsider.bearer())).hasStatus(HttpStatus.NOT_FOUND);
            assertThat(get("/api/v1/ideas/" + team[0] + "/applications", outsider)).hasStatus(HttpStatus.NOT_FOUND);
            assertThat(post("/api/v1/applications/" + application + "/accept", outsider, null))
                    .hasStatus(HttpStatus.NOT_FOUND);
            // Members are not owners: they cannot manage the team or read the inbox.
            assertThat(get("/api/v1/ideas/" + team[0] + "/applications", applicant)).hasStatus(HttpStatus.NOT_FOUND);
            assertThat(mvc.delete().uri("/api/v1/teams/" + team[2] + "/members/" + owner.id())
                    .header(HttpHeaders.AUTHORIZATION, applicant.bearer())).hasStatus(HttpStatus.NOT_FOUND);
            assertThat(get("/api/v1/ideas/" + team[0], outsider)).bodyJson()
                    .extractingPath("$.details").isNull();
        }

        String postIdeaRoleOfOtherOpenRole(String ideaId) {
            return read(get("/api/v1/ideas/" + ideaId, owner), "$.roles[1].id");
        }

        @Test
        void leavingFreesThePlaceAndClosesTheDetails() {
            String[] team = ideaWithMember();

            assertThat(post("/api/v1/teams/" + team[2] + "/leave", applicant, null)).hasStatus(HttpStatus.NO_CONTENT);

            assertThat(get("/api/v1/ideas/" + team[0], applicant)).bodyJson()
                    .hasPathSatisfying("$.roles[0].filled", v -> assertThat(v).isEqualTo(0))
                    .hasPathSatisfying("$.details", v -> assertThat(v).isNull());
            assertThat(get("/api/v1/teams/" + team[2], applicant)).hasStatus(HttpStatus.NOT_FOUND);
            assertThat(get("/api/v1/me/teams", applicant)).bodyJson().extractingPath("$.length()").isEqualTo(0);
            assertThat(post("/api/v1/teams/" + team[2] + "/leave", owner, null))
                    .hasStatus(HttpStatus.CONFLICT).bodyJson().extractingPath("$.code").isEqualTo("owner_cannot_leave");
        }

        @Test
        void theOwnerCanRemoveAMemberAndTakeSomeoneElseInTheirPlace() {
            String[] team = ideaWithMember();

            assertThat(mvc.delete().uri("/api/v1/teams/" + team[2] + "/members/" + applicant.id())
                    .header(HttpHeaders.AUTHORIZATION, owner.bearer())).hasStatus(HttpStatus.NO_CONTENT);

            SignedInUser replacement = users.signUp();
            String application = applicationId(apply(replacement, team[0], team[1]));
            assertThat(post("/api/v1/applications/" + application + "/accept", owner, null)).hasStatusOk();
            assertThat(get("/api/v1/teams/" + team[2], owner)).bodyJson()
                    .hasPathSatisfying("$.members[*].username",
                            v -> assertThat(v).asList().containsExactly(owner.username(), replacement.username()));
        }

        @Test
        void shippedProjectsStayOnProfilesClosedOnesDoNot() {
            String[] team = ideaWithMember();
            assertThat(post("/api/v1/ideas/" + team[0] + "/status", owner, Map.of("status", "SHIPPED"))).hasStatusOk();
            assertThat(mvc.get().uri("/api/v1/users/" + applicant.username() + "/projects")).bodyJson()
                    .extractingPath("$[0].status").isEqualTo("SHIPPED");

            String[] other = postIdea(owner);
            String application = applicationId(apply(applicant, other[0], other[2]));
            assertThat(post("/api/v1/applications/" + application + "/accept", owner, null)).hasStatusOk();
            assertThat(post("/api/v1/ideas/" + other[0] + "/close", owner, null)).hasStatusOk();
            assertThat(mvc.get().uri("/api/v1/users/" + applicant.username() + "/projects")).bodyJson()
                    .extractingPath("$.length()").isEqualTo(1);
        }
    }

    MvcTestResult put(String uri, SignedInUser user, Object body) {
        return mvc.put().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer())
                .contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body)).exchange();
    }
}
