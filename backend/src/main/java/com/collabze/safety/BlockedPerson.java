package com.collabze.safety;

import java.time.Instant;
import java.util.UUID;

/** Someone I blocked (GET /me/blocks). */
public record BlockedPerson(UUID id, String username, String displayName, String avatarUrl, Instant blockedAt) {
}
