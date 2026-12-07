package com.collabze.user;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.UUID;

/**
 * The account as other modules and the client see it. Never contains the password hash.
 *
 * @param avatarUrl     null until the user uploads a picture
 * @param emailVerified the user clicked the link in the verification email
 * @param onboarded     the user finished onboarding (availability and timezone)
 */
public record UserAccount(
        UUID id,
        String email,
        String username,
        String displayName,
        String avatarUrl,
        String timezone,
        Integer hoursPerWeek,
        boolean emailVerified,
        boolean onboarded) {

    /** Seeded demo accounts live under this domain; {@code .invalid} can never receive mail. */
    public static final String DEMO_DOMAIN = "demo.collabze.invalid";

    /** The shared account visitors sign in to with "Try the demo". */
    public static final String DEMO_EMAIL = "you@" + DEMO_DOMAIN;

    /** A seeded demo account: shared or sample, never a real person's. */
    @JsonProperty("demo")
    public boolean demo() {
        return isDemoEmail(email);
    }

    public static boolean isDemoEmail(String email) {
        return email != null && email.toLowerCase(java.util.Locale.ROOT).endsWith("@" + DEMO_DOMAIN);
    }
}
