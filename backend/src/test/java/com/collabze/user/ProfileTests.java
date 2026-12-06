package com.collabze.user;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.skill.SkillService;
import com.collabze.skill.SkillView;
import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import com.collabze.support.TestUsers;
import com.collabze.support.TestUsers.SignedInUser;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class ProfileTests {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    SkillService skillService;

    SignedInUser riya;

    @BeforeEach
    void setUp() {
        riya = new TestUsers(mvc, mailer).signUp();
    }

    private MvcTestResult put(String uri, String json) {
        return mvc.put().uri(uri).header(HttpHeaders.AUTHORIZATION, riya.bearer())
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private SkillView skill(String slug) {
        return skillService.all().stream().filter(s -> s.slug().equals(slug)).findFirst().orElseThrow();
    }

    @Nested
    class EditingTheProfile {

        @Test
        void aNewProfileHasOnlyTheBasics() {
            assertThat(mvc.get().uri("/api/v1/me/profile").header(HttpHeaders.AUTHORIZATION, riya.bearer()))
                    .hasStatusOk()
                    .bodyJson()
                    .hasPathSatisfying("$.username", v -> assertThat(v).isEqualTo(riya.username()))
                    .hasPathSatisfying("$.bio", v -> assertThat(v).isNull())
                    .hasPathSatisfying("$.avatarUrl", v -> assertThat(v).isNull())
                    .hasPathSatisfying("$.skills", v -> assertThat(v).asList().isEmpty());
        }

        @Test
        void savedFieldsAppearOnThePublicProfileWithoutTheEmail() {
            assertThat(put("/api/v1/me/profile", """
                    {"displayName":"  Riya Sharma ","bio":"I build small tools for students.",
                     "githubUrl":"https://github.com/riya-s","portfolioUrl":"https://riya.dev/work"}
                    """)).hasStatusOk();

            MvcTestResult publicProfile = mvc.get().uri("/api/v1/users/" + riya.username().toUpperCase()).exchange();

            assertThat(publicProfile).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.displayName", v -> assertThat(v).isEqualTo("Riya Sharma"))
                    .hasPathSatisfying("$.bio", v -> assertThat(v).isEqualTo("I build small tools for students."))
                    .hasPathSatisfying("$.githubUrl", v -> assertThat(v).isEqualTo("https://github.com/riya-s"))
                    .hasPathSatisfying("$.portfolioUrl", v -> assertThat(v).isEqualTo("https://riya.dev/work"))
                    .doesNotHavePath("$.email");
            assertThat(TestUsers.bodyOf(publicProfile)).doesNotContain(riya.email());
        }

        @Test
        void emptyOptionalFieldsAreCleared() {
            put("/api/v1/me/profile", """
                    {"displayName":"Riya","bio":"Hello","githubUrl":"https://github.com/riya","portfolioUrl":"https://riya.dev"}
                    """);

            assertThat(put("/api/v1/me/profile", """
                    {"displayName":"Riya","bio":"  ","githubUrl":"","portfolioUrl":null}
                    """)).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.bio", v -> assertThat(v).isNull())
                    .hasPathSatisfying("$.githubUrl", v -> assertThat(v).isNull())
                    .hasPathSatisfying("$.portfolioUrl", v -> assertThat(v).isNull());
        }

        @Test
        void invalidFieldsAreRejectedOneByOne() {
            assertThat(put("/api/v1/me/profile", """
                    {"displayName":"","bio":"%s","githubUrl":"https://gitlab.com/riya",
                     "portfolioUrl":"javascript:alert(1)"}
                    """.formatted("x".repeat(501))))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[*].field").asArray()
                    .containsExactlyInAnyOrder("displayName", "bio", "githubUrl", "portfolioUrl");
        }

        @Test
        void editingRequiresSigningIn() {
            assertThat(mvc.put().uri("/api/v1/me/profile").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"displayName\":\"Riya\"}"))
                    .hasStatus(HttpStatus.UNAUTHORIZED);
        }
    }

    @Nested
    class PublicProfiles {

        @Test
        void unknownUsernamesAre404() {
            assertThat(mvc.get().uri("/api/v1/users/nobody_here_123")).hasStatus(HttpStatus.NOT_FOUND);
        }

        @Test
        void accountsThatNeverVerifiedTheirEmailHaveNoProfile() {
            String username = "unverified_" + UUID.randomUUID().toString().substring(0, 8);
            assertThat(mvc.post().uri("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                    {"email":"%s@example.com","username":"%s","displayName":"Not Yet","password":"long enough pw"}
                    """.formatted(username, username))).hasStatus(HttpStatus.ACCEPTED);

            assertThat(mvc.get().uri("/api/v1/users/" + username)).hasStatus(HttpStatus.NOT_FOUND);
        }
    }

    @Nested
    class Skills {

        @Test
        void theListIsReplacedAndShownStrongestFirst() {
            String react = skill("react").id().toString();
            String figma = skill("figma").id().toString();
            String java = skill("java").id().toString();

            assertThat(put("/api/v1/me/skills", """
                    {"skills":[{"skillId":"%s","level":"BEGINNER"},{"skillId":"%s","level":"ADVANCED"},
                               {"skillId":"%s","level":"ADVANCED"}]}
                    """.formatted(figma, react, java)))
                    .hasStatusOk().bodyJson().extractingPath("$.skills[*].slug").asArray()
                    .containsExactly("java", "react", "figma");

            // Change a level, drop one skill.
            assertThat(put("/api/v1/me/skills", """
                    {"skills":[{"skillId":"%s","level":"INTERMEDIATE"},{"skillId":"%s","level":"ADVANCED"}]}
                    """.formatted(figma, react)))
                    .hasStatusOk().bodyJson().extractingPath("$.skills[*].level").asArray()
                    .containsExactly("ADVANCED", "INTERMEDIATE");

            assertThat(mvc.get().uri("/api/v1/users/" + riya.username()))
                    .bodyJson().extractingPath("$.skills[*].slug").asArray().containsExactly("react", "figma");
        }

        @Test
        void anEmptyListClearsAllSkills() {
            put("/api/v1/me/skills", """
                    {"skills":[{"skillId":"%s","level":"ADVANCED"}]}
                    """.formatted(skill("go").id()));

            assertThat(put("/api/v1/me/skills", "{\"skills\":[]}"))
                    .hasStatusOk().bodyJson().extractingPath("$.skills").asArray().isEmpty();
        }

        @Test
        void repeatedSkillsAreRejected() {
            String go = skill("go").id().toString();

            assertThat(put("/api/v1/me/skills", """
                    {"skills":[{"skillId":"%s","level":"ADVANCED"},{"skillId":"%s","level":"BEGINNER"}]}
                    """.formatted(go, go)))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[0].field").isEqualTo("skills");
        }

        @Test
        void unknownSkillsAreRejected() {
            assertThat(put("/api/v1/me/skills", """
                    {"skills":[{"skillId":"%s","level":"ADVANCED"}]}
                    """.formatted(UUID.randomUUID())))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[0].field").isEqualTo("skills");
        }

        @Test
        void atMostTwentySkills() {
            String json = skillService.all().stream().limit(UserService.MAX_SKILLS + 1)
                    .map(s -> "{\"skillId\":\"%s\",\"level\":\"BEGINNER\"}".formatted(s.id()))
                    .collect(Collectors.joining(",", "{\"skills\":[", "]}"));

            assertThat(put("/api/v1/me/skills", json))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[0].message").isEqualTo("Choose at most 20 skills.");
        }

        @Test
        void missingLevelIsAFieldError() {
            assertThat(put("/api/v1/me/skills", """
                    {"skills":[{"skillId":"%s"}]}
                    """.formatted(skill("go").id())))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[0].field").isEqualTo("skills[0].level");
        }

        @Test
        void skillsAreNotAffectedByOtherMembers() {
            SignedInUser arjun = new TestUsers(mvc, mailer).signUp();
            put("/api/v1/me/skills", """
                    {"skills":[{"skillId":"%s","level":"ADVANCED"}]}
                    """.formatted(skill("rust").id()));

            assertThat(mvc.get().uri("/api/v1/users/" + arjun.username()))
                    .bodyJson().extractingPath("$.skills").asArray().isEmpty();
        }
    }
}
