package com.collabze.user;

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
}
