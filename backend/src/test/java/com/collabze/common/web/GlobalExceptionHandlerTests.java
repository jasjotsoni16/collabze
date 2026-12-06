package com.collabze.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.common.error.ApiException;
import com.collabze.common.error.ConflictException;
import com.collabze.common.error.InvalidFieldException;
import com.collabze.common.error.NotFoundException;
import com.collabze.common.error.TooManyRequestsException;
import java.time.Duration;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

/**
 * Fast, Spring-context-free test of the error contract every endpoint relies on.
 */
class GlobalExceptionHandlerTests {

    private final MockMvcTester mvc = MockMvcTester.create(
            MockMvcBuilders.standaloneSetup(new ThrowingController())
                    .setControllerAdvice(new GlobalExceptionHandler())
                    .build());

    @Test
    void notFoundBecomes404Problem() {
        assertThat(mvc.get().uri("/not-found"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .hasPathSatisfying("$.title", title -> assertThat(title).isEqualTo("Not found"))
                .hasPathSatisfying("$.detail", detail -> assertThat(detail).isEqualTo("Idea not found"))
                .hasPathSatisfying("$.status", status -> assertThat(status).isEqualTo(404));
    }

    @Test
    void conflictBecomes409Problem() {
        assertThat(mvc.get().uri("/conflict"))
                .hasStatus(HttpStatus.CONFLICT)
                .bodyJson().extractingPath("$.detail").isEqualTo("This role is already full");
    }

    @Test
    void staleVersionBecomes409Problem() {
        assertThat(mvc.get().uri("/stale"))
                .hasStatus(HttpStatus.CONFLICT)
                .bodyJson().extractingPath("$.detail")
                .isEqualTo("This item was changed by someone else. Reload it and try again.");
    }

    @Test
    void invalidBodyListsEachFieldError() {
        assertThat(mvc.post().uri("/validated")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title": "", "code": "too-long"}
                        """))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .hasPathSatisfying("$.title", title -> assertThat(title).isEqualTo("Validation failed"))
                .extractingPath("$.errors[*].field").asArray()
                .containsExactlyInAnyOrder("title", "code");
    }

    @Test
    void invalidRequestParamListsTheParameter() {
        assertThat(mvc.get().uri("/page?page=0"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson().extractingPath("$.errors[0].field").isEqualTo("page");
    }

    @Test
    void malformedJsonIs400Problem() {
        assertThat(mvc.post().uri("/validated").contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON);
    }

    @Test
    void unexpectedErrorHidesInternalDetails() {
        assertThat(mvc.get().uri("/boom"))
                .hasStatus(HttpStatus.INTERNAL_SERVER_ERROR)
                .bodyJson().extractingPath("$.detail").asString()
                .doesNotContain("database password")
                .isEqualTo("Something went wrong on our side. Please try again.");
    }

    @Test
    void conflictOnAFieldAlsoListsTheField() {
        assertThat(mvc.get().uri("/conflict-field"))
                .hasStatus(HttpStatus.CONFLICT)
                .bodyJson().extractingPath("$.errors[0].field").isEqualTo("username");
    }

    @Test
    void invalidFieldBecomes400WithTheField() {
        assertThat(mvc.get().uri("/invalid-field"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .hasPathSatisfying("$.title", title -> assertThat(title).isEqualTo("Validation failed"))
                .extractingPath("$.errors[0].field").isEqualTo("currentPassword");
    }

    @Test
    void apiExceptionCarriesStatusTitleAndCode() {
        assertThat(mvc.get().uri("/api-exception"))
                .hasStatus(HttpStatus.FORBIDDEN)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .hasPathSatisfying("$.title", title -> assertThat(title).isEqualTo("Email not verified"))
                .extractingPath("$.code").isEqualTo("email_not_verified");
    }

    @Test
    void rateLimitIs429WithRetryAfter() {
        assertThat(mvc.get().uri("/rate-limited"))
                .hasStatus(HttpStatus.TOO_MANY_REQUESTS)
                .hasHeader("Retry-After", "42")
                .bodyJson().extractingPath("$.code").isEqualTo("rate_limited");
    }

    @Test
    void oversizedUploadIs413WithACode() {
        assertThat(mvc.get().uri("/too-large"))
                .hasStatus(HttpStatus.CONTENT_TOO_LARGE)
                .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson().extractingPath("$.code").isEqualTo("file_too_large");
    }

    record CreateRequest(@NotBlank String title, @Size(max = 5) String code) {
    }

    @RestController
    static class ThrowingController {

        @GetMapping("/not-found")
        void notFound() {
            throw new NotFoundException("Idea not found");
        }

        @GetMapping("/conflict")
        void conflict() {
            throw new ConflictException("This role is already full");
        }

        @GetMapping("/conflict-field")
        void conflictField() {
            throw new ConflictException("This username is already taken.", "username");
        }

        @GetMapping("/invalid-field")
        void invalidField() {
            throw new InvalidFieldException("currentPassword", "Current password is incorrect.");
        }

        @GetMapping("/api-exception")
        void apiException() {
            throw new ApiException(HttpStatus.FORBIDDEN, "Email not verified", "Confirm your email first.",
                    "email_not_verified");
        }

        @GetMapping("/rate-limited")
        void rateLimited() {
            throw new TooManyRequestsException(Duration.ofMillis(41_200));
        }

        @GetMapping("/too-large")
        void tooLarge() {
            throw new MaxUploadSizeExceededException(2 * 1024 * 1024);
        }

        @GetMapping("/stale")
        void stale() {
            throw new ObjectOptimisticLockingFailureException(Object.class, "task-1");
        }

        @GetMapping("/boom")
        void boom() {
            throw new IllegalStateException("database password is hunter2");
        }

        @PostMapping("/validated")
        void validated(@Valid @RequestBody CreateRequest request) {
        }

        @GetMapping("/page")
        void page(@RequestParam @Min(1) int page) {
        }
    }
}
