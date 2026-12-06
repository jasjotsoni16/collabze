package com.collabze.common.error;

import java.time.Duration;
import org.springframework.http.HttpStatus;

/** A rate limit was hit. The response is a 429 with a {@code Retry-After} header. */
public class TooManyRequestsException extends ApiException {

    private final Duration retryAfter;

    public TooManyRequestsException(Duration retryAfter) {
        super(HttpStatus.TOO_MANY_REQUESTS, "Too many requests",
                "Too many attempts. Wait a moment and try again.", "rate_limited");
        this.retryAfter = retryAfter;
    }

    public Duration retryAfter() {
        return retryAfter;
    }
}
