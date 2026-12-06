package com.collabze.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Authentication settings ({@code app.auth.*}).
 *
 * @param jwtSecret         base64-encoded HMAC key, at least 32 bytes ({@code openssl rand -base64 32})
 * @param accessTokenTtl    lifetime of the JWT kept in browser memory
 * @param refreshTokenTtl   lifetime of each refresh token (renewed on every rotation)
 * @param refreshReuseGrace how long a just-rotated refresh token is still accepted, so two tabs refreshing at the
 *                          same moment are not mistaken for token theft
 * @param verifyEmailTtl    lifetime of the email verification link
 * @param resetPasswordTtl  lifetime of the password reset link
 * @param cookieSecure      add {@code Secure} to the refresh cookie; off only for plain-http local development
 * @param rateLimits        per-IP (and per-email for login) request budgets
 */
@Validated
@ConfigurationProperties("app.auth")
record AuthProperties(
        @NotBlank String jwtSecret,
        @NotNull Duration accessTokenTtl,
        @NotNull Duration refreshTokenTtl,
        @NotNull Duration refreshReuseGrace,
        @NotNull Duration verifyEmailTtl,
        @NotNull Duration resetPasswordTtl,
        boolean cookieSecure,
        @Valid @NotNull RateLimits rateLimits) {

    record RateLimits(
            @Valid @NotNull Limit login,
            @Valid @NotNull Limit register,
            @Valid @NotNull Limit emailRequest,
            @Valid @NotNull Limit usernameCheck) {
    }

    /** At most {@code capacity} requests per {@code period}, refilled smoothly. */
    record Limit(@Min(1) int capacity, @NotNull Duration period) {
    }
}
