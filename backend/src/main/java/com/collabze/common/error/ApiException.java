package com.collabze.common.error;

import org.springframework.http.HttpStatus;

/**
 * An expected failure with a specific HTTP status, for cases the dedicated exceptions do not cover
 * (wrong password, expired link, unverified email, ...).
 * <p>
 * {@code code} is a stable, machine-readable reason the client can branch on (for example
 * {@code email_not_verified}); the message is the human-readable {@code detail}.
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String title;
    private final String code;

    public ApiException(HttpStatus status, String title, String detail, String code) {
        super(detail);
        this.status = status;
        this.title = title;
        this.code = code;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }

    /** Machine-readable reason, or {@code null}. */
    public String code() {
        return code;
    }
}
