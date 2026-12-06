package com.collabze;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@IntegrationTest
class ApplicationIntegrationTests {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @Test
    void flywayMigrationsRanAgainstTheTestDatabase() {
        Boolean eventTableExists = jdbc.sql("SELECT to_regclass('event_publication') IS NOT NULL")
                .query(Boolean.class)
                .single();
        assertThat(eventTableExists).isTrue();
    }

    @Test
    void livenessAndReadinessAreUpWithoutAuthentication() {
        assertThat(mvc.get().uri("/actuator/health/liveness"))
                .hasStatusOk()
                .bodyJson().extractingPath("$.status").isEqualTo("UP");
        assertThat(mvc.get().uri("/actuator/health/readiness"))
                .hasStatusOk()
                .bodyJson().extractingPath("$.status").isEqualTo("UP");
    }

    @Test
    void protectedEndpointsAnswer401AsProblemDetail() {
        assertThat(mvc.get().uri("/api/v1/anything"))
                .hasStatus(HttpStatus.UNAUTHORIZED)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson().extractingPath("$.title").isEqualTo("Unauthorized");
    }

    @Test
    void apiDocsAreDisabledOutsideDev() {
        assertThat(mvc.get().uri("/v3/api-docs")).hasStatus(HttpStatus.NOT_FOUND);
    }
}
