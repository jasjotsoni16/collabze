package com.collabze.skill;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@IntegrationTest
class SkillApiTests {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    SkillService skills;

    @Test
    void theSeededListIsPublicAndCacheable() {
        assertThat(mvc.get().uri("/api/v1/skills"))
                .hasStatusOk()
                .hasHeader(HttpHeaders.CACHE_CONTROL, "max-age=3600, public")
                .bodyJson()
                .extractingPath("$.length()").asNumber().satisfies(n -> assertThat(n.intValue()).isGreaterThan(90));
    }

    @Test
    void skillsAreGroupedByCategoryInDisplayOrderThenByName() {
        var all = skills.all();

        assertThat(all).isSortedAccordingTo((a, b) -> a.category() != b.category()
                ? a.category().compareTo(b.category())
                : String.CASE_INSENSITIVE_ORDER.compare(a.name(), b.name()));
        assertThat(all).filteredOn(s -> s.slug().equals("react")).singleElement()
                .satisfies(react -> {
                    assertThat(react.name()).isEqualTo("React");
                    assertThat(react.category()).isEqualTo(SkillCategory.FRONTEND);
                });
    }

    @Test
    void findAllIgnoresUnknownIds() {
        var react = skills.all().getFirst();

        assertThat(skills.findAll(java.util.List.of(react.id(), java.util.UUID.randomUUID())))
                .containsOnlyKeys(react.id());
    }
}
