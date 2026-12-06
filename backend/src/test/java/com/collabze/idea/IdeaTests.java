package com.collabze.idea;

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
import java.util.UUID;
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
class IdeaTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    SkillService skills;

    SignedInUser owner;
    SignedInUser other;

    @BeforeEach
    void setUp() {
        TestUsers users = new TestUsers(mvc, mailer);
        owner = users.signUp();
        other = users.signUp();
    }

    String skill(String slug) {
        return skills.findBySlugs(List.of(slug)).getFirst().id().toString();
    }

    /** A valid idea; tests change what they need. */
    Map<String, Object> idea(String title) {
        Map<String, Object> idea = new HashMap<>();
        idea.put("title", title);
        idea.put("summary", "A planner that turns a syllabus into weekly study sessions.");
        idea.put("details", "Secret plan: we start with the calendar sync, repo is private for now.");
        idea.put("stage", "PROTOTYPE");
        idea.put("ownerRole", "Frontend developer");
        idea.put("ownerSkillIds", List.of(skill("react")));
        idea.put("roles", new ArrayList<>(List.of(
                role(null, "Backend developer", 1, "spring-boot", "postgresql"),
                role(null, "Product designer", 1, "figma"))));
        idea.put("stackSkillIds", List.of(skill("typescript")));
        idea.put("hoursPerWeek", 6);
        idea.put("durationWeeks", 8);
        idea.put("timezoneFrom", 4);
        idea.put("timezoneTo", 9);
        return idea;
    }

    Map<String, Object> role(String id, String title, int slots, String... skillSlugs) {
        Map<String, Object> role = new HashMap<>();
        role.put("id", id);
        role.put("title", title);
        role.put("description", "Owns the " + title.toLowerCase() + " work.");
        role.put("slots", slots);
        role.put("skillIds", List.of(skillSlugs).stream().map(this::skill).toList());
        return role;
    }

    MvcTestResult post(String uri, SignedInUser user, Object body) {
        var request = mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer());
        return body == null ? request.exchange()
                : request.contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body)).exchange();
    }

    MvcTestResult put(String uri, SignedInUser user, Object body) {
        return mvc.put().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer())
                .contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body)).exchange();
    }

    String create(SignedInUser user, Map<String, Object> idea) {
        MvcTestResult created = post("/api/v1/ideas", user, idea);
        assertThat(created).hasStatus(HttpStatus.CREATED);
        return JsonPath.read(TestUsers.bodyOf(created), "$.id");
    }

    static <T> T read(MvcTestResult result, String path) {
        return JsonPath.read(TestUsers.bodyOf(result), path);
    }

    /** A word no other test uses, so text searches only see this test's ideas. */
    static String uniqueWord() {
        StringBuilder word = new StringBuilder("zq");
        UUID.randomUUID().toString().chars().filter(Character::isLetter).limit(8).forEach(c -> word.append((char) c));
        return word.toString();
    }

    @Nested
    class Posting {

        @Test
        void anIdeaIsCreatedOpenWithItsRolesInOrder() {
            MvcTestResult created = post("/api/v1/ideas", owner, idea("Study planner for exams"));

            assertThat(created).hasStatus(HttpStatus.CREATED)
                    .hasHeader(HttpHeaders.LOCATION, "/api/v1/ideas/" + read(created, "$.id"))
                    .bodyJson()
                    .hasPathSatisfying("$.status", v -> assertThat(v).isEqualTo("OPEN"))
                    .hasPathSatisfying("$.owner.username", v -> assertThat(v).isEqualTo(owner.username()))
                    .hasPathSatisfying("$.owner.strengths[0].slug", v -> assertThat(v).isEqualTo("react"))
                    .hasPathSatisfying("$.roles[*].title",
                            v -> assertThat(v).asList().containsExactly("Backend developer", "Product designer"))
                    .hasPathSatisfying("$.roles[0].skills[*].slug",
                            v -> assertThat(v).asList().containsExactlyInAnyOrder("spring-boot", "postgresql"))
                    .hasPathSatisfying("$.roles[0].filled", v -> assertThat(v).isEqualTo(0))
                    .hasPathSatisfying("$.commitment.timezoneFrom", v -> assertThat(v).isEqualTo(4))
                    .hasPathSatisfying("$.viewer.isOwner", v -> assertThat(v).isEqualTo(true))
                    .hasPathSatisfying("$.details", v -> assertThat(v).asString().startsWith("Secret plan"));
        }

        @Test
        void invalidIdeasAreRejectedFieldByField() {
            Map<String, Object> idea = idea("Tiny");
            idea.put("roles", List.of());
            idea.put("timezoneFrom", 9);
            idea.put("timezoneTo", 2);
            idea.put("ownerSkillIds", List.of());

            assertThat(post("/api/v1/ideas", owner, idea))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[*].field").asArray()
                    .containsExactlyInAnyOrder("title", "roles", "timezoneWindow", "ownerSkillIds");
        }

        @Test
        void unknownSkillsAreRejected() {
            Map<String, Object> idea = idea("Study planner for exams");
            idea.put("stackSkillIds", List.of(UUID.randomUUID().toString()));

            assertThat(post("/api/v1/ideas", owner, idea))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[0].field").isEqualTo("stackSkillIds");
        }

        @Test
        void postingRequiresSigningIn() {
            assertThat(mvc.post().uri("/api/v1/ideas").contentType(MediaType.APPLICATION_JSON)
                    .content(JSON.writeValueAsString(idea("Study planner for exams"))))
                    .hasStatus(HttpStatus.UNAUTHORIZED);
        }

        @Test
        void anOwnerCanRunAtMostFiveLiveIdeas() {
            for (int i = 0; i < 5; i++) {
                create(owner, idea("Live idea number " + i));
            }

            assertThat(post("/api/v1/ideas", owner, idea("One idea too many")))
                    .hasStatus(HttpStatus.CONFLICT)
                    .bodyJson().extractingPath("$.code").isEqualTo("too_many_ideas");
        }
    }

    @Nested
    class Reading {

        @Test
        void detailsAreHiddenFromEveryoneButMembers() {
            String id = create(owner, idea("Study planner for exams"));

            assertThat(mvc.get().uri("/api/v1/ideas/" + id)).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.details", v -> assertThat(v).isNull())
                    .hasPathSatisfying("$.viewer.canSeeDetails", v -> assertThat(v).isEqualTo(false));
            MvcTestResult asOther = mvc.get().uri("/api/v1/ideas/" + id)
                    .header(HttpHeaders.AUTHORIZATION, other.bearer()).exchange();
            assertThat(asOther).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.details", v -> assertThat(v).isNull())
                    .hasPathSatisfying("$.viewer.isOwner", v -> assertThat(v).isEqualTo(false));
            assertThat(TestUsers.bodyOf(asOther)).doesNotContain("Secret plan");
        }

        @Test
        void unknownIdeasAre404() {
            assertThat(mvc.get().uri("/api/v1/ideas/" + UUID.randomUUID())).hasStatus(HttpStatus.NOT_FOUND);
        }

        @Test
        void myIdeasListsEveryStatusNewestFirst() {
            String first = create(owner, idea("First idea of mine"));
            String second = create(owner, idea("Second idea of mine"));
            post("/api/v1/ideas/" + first + "/close", owner, null);

            assertThat(mvc.get().uri("/api/v1/me/ideas").header(HttpHeaders.AUTHORIZATION, owner.bearer()))
                    .hasStatusOk().bodyJson().extractingPath("$[*].id").asArray().containsExactly(second, first);
        }
    }

    @Nested
    class Editing {

        @Test
        void rolesAreKeptByIdAddedAndRemovedAndTheVersionMoves() {
            String id = create(owner, idea("Study planner for exams"));
            MvcTestResult before = mvc.get().uri("/api/v1/ideas/" + id)
                    .header(HttpHeaders.AUTHORIZATION, owner.bearer()).exchange();
            String backendId = read(before, "$.roles[0].id");
            int version = read(before, "$.version");

            Map<String, Object> edit = idea("Study planner for finals");
            edit.put("roles", List.of(
                    role(null, "Mobile developer", 2, "flutter"),
                    role(backendId, "Backend engineer", 1, "go")));
            edit.put("version", version);

            MvcTestResult edited = put("/api/v1/ideas/" + id, owner, edit);
            assertThat(edited).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.title", v -> assertThat(v).isEqualTo("Study planner for finals"))
                    .hasPathSatisfying("$.roles[*].title",
                            v -> assertThat(v).asList().containsExactly("Mobile developer", "Backend engineer"))
                    .hasPathSatisfying("$.roles[1].id", v -> assertThat(v).isEqualTo(backendId))
                    .hasPathSatisfying("$.roles[1].skills[*].slug", v -> assertThat(v).asList().containsExactly("go"));
            assertThat((Integer) read(edited, "$.version")).isGreaterThan(version);
        }

        @Test
        void aStaleVersionIsRejected() {
            String id = create(owner, idea("Study planner for exams"));
            Map<String, Object> edit = idea("Study planner, edited");
            edit.put("version", 0);
            assertThat(put("/api/v1/ideas/" + id, owner, edit)).hasStatusOk();

            Map<String, Object> staleEdit = idea("Study planner, edited again");
            staleEdit.put("version", 0);
            assertThat(put("/api/v1/ideas/" + id, owner, staleEdit))
                    .hasStatus(HttpStatus.CONFLICT)
                    .bodyJson().extractingPath("$.code").isEqualTo("stale_version");
        }

        @Test
        void onlyTheOwnerCanEditOrClose() {
            String id = create(owner, idea("Study planner for exams"));
            Map<String, Object> edit = idea("Hijacked title here");
            edit.put("version", 0);

            assertThat(put("/api/v1/ideas/" + id, other, edit))
                    .hasStatus(HttpStatus.FORBIDDEN)
                    .bodyJson().extractingPath("$.code").isEqualTo("not_owner");
            assertThat(post("/api/v1/ideas/" + id + "/close", other, null)).hasStatus(HttpStatus.FORBIDDEN);
        }

        @Test
        void rolesFromAnotherIdeaAreRejected() {
            String mine = create(owner, idea("Study planner for exams"));
            String theirs = create(other, idea("Someone else's idea"));
            String foreignRole = read(mvc.get().uri("/api/v1/ideas/" + theirs).exchange(), "$.roles[0].id");
            Map<String, Object> edit = idea("Study planner for exams");
            edit.put("roles", List.of(role(foreignRole, "Stolen role", 1, "go")));
            edit.put("version", 0);

            assertThat(put("/api/v1/ideas/" + mine, owner, edit))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[0].field").isEqualTo("roles[0]");
        }

        @Test
        void aClosedIdeaCanBeReopenedButNotEditedWhileClosed() {
            String id = create(owner, idea("Study planner for exams"));

            assertThat(post("/api/v1/ideas/" + id + "/close", owner, null)).hasStatusOk()
                    .bodyJson().extractingPath("$.status").isEqualTo("ABANDONED");
            Map<String, Object> edit = idea("Edited while closed");
            edit.put("version", 1);
            assertThat(put("/api/v1/ideas/" + id, owner, edit))
                    .hasStatus(HttpStatus.CONFLICT).bodyJson().extractingPath("$.code").isEqualTo("idea_closed");

            assertThat(post("/api/v1/ideas/" + id + "/reopen", owner, null)).hasStatusOk()
                    .bodyJson().extractingPath("$.status").isEqualTo("OPEN");
        }
    }

    @Nested
    class Searching {

        MvcTestResult search(String query) {
            return mvc.get().uri("/api/v1/ideas?" + query).exchange();
        }

        @Test
        void textMatchesTitlePitchAndRoleTitlesButNeverTheMembersOnlyDetails() {
            String word = uniqueWord();
            Map<String, Object> inTitle = idea("Planner " + word);
            Map<String, Object> inRole = idea("Another study idea");
            inRole.put("roles", List.of(role(null, "Developer " + word, 1, "go")));
            Map<String, Object> inDetails = idea("Hidden match idea");
            inDetails.put("details", "Only members know the codename " + word);
            String titleId = create(owner, inTitle);
            String roleId = create(owner, inRole);
            create(owner, inDetails);

            assertThat(search("q=" + word)).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.totalItems", v -> assertThat(v).isEqualTo(2))
                    .hasPathSatisfying("$.items[*].id", v -> assertThat(v).asList()
                            .containsExactly(titleId, roleId));  // title (weight A) ranks above role title (B)
        }

        @Test
        void filtersBySkillStageAndCommitment() {
            String word = uniqueWord();
            Map<String, Object> flutterIdea = idea("Mobile " + word);
            flutterIdea.put("roles", List.of(role(null, "Mobile developer", 1, "flutter")));
            flutterIdea.put("stage", "IDEA");
            flutterIdea.put("hoursPerWeek", 4);
            Map<String, Object> rustStack = idea("Systems " + word);
            rustStack.put("stackSkillIds", List.of(skill("rust")));
            rustStack.put("hoursPerWeek", 12);
            rustStack.put("durationWeeks", 20);
            String flutterId = create(owner, flutterIdea);
            String rustId = create(owner, rustStack);

            assertThat(search("q=" + word + "&skill=flutter")).bodyJson()
                    .extractingPath("$.items[*].id").asArray().containsExactly(flutterId);
            assertThat(search("q=" + word + "&skill=rust&skill=flutter")).bodyJson()
                    .extractingPath("$.totalItems").isEqualTo(2);
            assertThat(search("q=" + word + "&stage=IDEA")).bodyJson()
                    .extractingPath("$.items[*].id").asArray().containsExactly(flutterId);
            assertThat(search("q=" + word + "&maxHours=8")).bodyJson()
                    .extractingPath("$.items[*].id").asArray().containsExactly(flutterId);
            assertThat(search("q=" + word + "&maxWeeks=10")).bodyJson()
                    .extractingPath("$.items[*].id").asArray().containsExactly(flutterId);
            assertThat(search("q=" + word + "&skill=no-such-skill")).bodyJson()
                    .extractingPath("$.totalItems").isEqualTo(0);
            assertThat(search("q=" + word)).bodyJson()
                    .extractingPath("$.items[*].id").asArray().contains(rustId);
        }

        @Test
        void closedIdeasAreNotListed() {
            String word = uniqueWord();
            String id = create(owner, idea("Closing " + word));
            post("/api/v1/ideas/" + id + "/close", owner, null);

            assertThat(search("q=" + word)).bodyJson().extractingPath("$.totalItems").isEqualTo(0);
            assertThat(mvc.get().uri("/api/v1/ideas/" + id)).hasStatusOk()
                    .bodyJson().extractingPath("$.status").isEqualTo("ABANDONED");
        }

        @Test
        void resultsArePaged() {
            String word = uniqueWord();
            for (int i = 0; i < 3; i++) {
                create(other, idea("Paged " + word + " " + i));
            }

            assertThat(search("q=" + word + "&size=2&page=1")).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.totalItems", v -> assertThat(v).isEqualTo(3))
                    .hasPathSatisfying("$.totalPages", v -> assertThat(v).isEqualTo(2))
                    .hasPathSatisfying("$.items.length()", v -> assertThat(v).isEqualTo(1));
        }

        @Test
        void searchSyntaxCannotBreakTheQuery() {
            assertThat(search("q=" + "%27%29%20or%201%3D1%20--%20%26%7C%21")).hasStatusOk();
            assertThat(search("size=500")).hasStatus(HttpStatus.BAD_REQUEST);
            assertThat(search("stage=LAUNCHED")).hasStatus(HttpStatus.BAD_REQUEST);
        }
    }
}
