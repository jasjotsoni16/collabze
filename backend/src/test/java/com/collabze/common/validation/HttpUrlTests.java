package com.collabze.common.validation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class HttpUrlTests {

    private final HttpUrl.Validator validator = new HttpUrl.Validator();

    @ParameterizedTest
    @ValueSource(strings = {"https://riya.dev", "http://example.com/work?tab=1#top", "https://sub.domain.co.in/a/b", ""})
    void accepts(String url) {
        assertThat(validator.isValid(url, null)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"javascript:alert(1)", "riya.dev", "ftp://example.com", "https://localhost",
            "https://user:pass@example.com", "https://exa mple.com", "https://", "data:text/html,hi", " "})
    void rejects(String url) {
        assertThat(validator.isValid(url, null)).isFalse();
    }
}
