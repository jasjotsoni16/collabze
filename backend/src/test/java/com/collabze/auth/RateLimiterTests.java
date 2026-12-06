package com.collabze.auth;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.collabze.common.error.TooManyRequestsException;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class RateLimiterTests {

    private final RateLimiter limiter = new RateLimiter();
    private final AuthProperties.Limit twoPerHour = new AuthProperties.Limit(2, Duration.ofHours(1));

    @Test
    void allowsTheBudgetThenRejectsWithARetryAfter() {
        limiter.check("login", "203.0.113.7", twoPerHour);
        limiter.check("login", "203.0.113.7", twoPerHour);

        assertThatThrownBy(() -> limiter.check("login", "203.0.113.7", twoPerHour))
                .isInstanceOfSatisfying(TooManyRequestsException.class,
                        ex -> org.assertj.core.api.Assertions.assertThat(ex.retryAfter()).isPositive());
    }

    @Test
    void budgetsAreSeparatePerKeyAndPerAction() {
        limiter.check("login", "203.0.113.7", twoPerHour);
        limiter.check("login", "203.0.113.7", twoPerHour);

        assertThatCode(() -> limiter.check("login", "198.51.100.1", twoPerHour)).doesNotThrowAnyException();
        assertThatCode(() -> limiter.check("register", "203.0.113.7", twoPerHour)).doesNotThrowAnyException();
    }
}
