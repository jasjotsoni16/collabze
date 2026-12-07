package com.collabze.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.skill.SkillService;
import com.collabze.support.TestUsers.SignedInUser;
import com.jayway.jsonpath.JsonPath;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.json.JsonMapper;

/** Builds an idea with a team over the API, for tests of team-scoped features (chat, tasks). */
public class TeamFixtures {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final MockMvcTester mvc;
    private final SkillService skills;

    public TeamFixtures(MockMvcTester mvc, SkillService skills) {
        this.mvc = mvc;
        this.skills = skills;
    }

    /** {@code owner}'s idea with {@code members} accepted onto its team; returns the team id. */
    public String team(SignedInUser owner, SignedInUser... members) {
        Map<String, Object> role = new HashMap<>();
        role.put("title", "Developer");
        role.put("slots", Math.max(1, members.length));
        role.put("skillIds", List.of(skill("java")));
        Map<String, Object> idea = new HashMap<>();
        idea.put("title", "Team fixture");
        idea.put("summary", "An idea that exists so a test has a team to work with.");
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
        String ideaId = JsonPath.read(TestUsers.bodyOf(created), "$.id");
        String roleId = JsonPath.read(TestUsers.bodyOf(created), "$.roles[0].id");
        for (SignedInUser member : members) {
            MvcTestResult applied = post("/api/v1/ideas/" + ideaId + "/applications", member,
                    Map.of("roleId", roleId, "message", "I would like to help build this, evenings work for me."));
            assertThat(applied).hasStatus(HttpStatus.CREATED);
            String applicationId = JsonPath.read(TestUsers.bodyOf(applied), "$.id");
            assertThat(post("/api/v1/applications/" + applicationId + "/accept", owner, null)).hasStatusOk();
        }
        return JsonPath.read(TestUsers.bodyOf(mvc.get().uri("/api/v1/me/teams")
                .header(HttpHeaders.AUTHORIZATION, owner.bearer()).exchange()), "$[0].id");
    }

    private String skill(String slug) {
        return skills.findBySlugs(List.of(slug)).getFirst().id().toString();
    }

    private MvcTestResult post(String uri, SignedInUser user, Object body) {
        var request = mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer());
        return body == null ? request.exchange()
                : request.contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body)).exchange();
    }
}
