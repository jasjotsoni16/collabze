package com.collabze.team;

import com.collabze.idea.IdeaStatus;
import java.time.Instant;
import java.util.UUID;

/** A project someone is building or built, shown publicly on their profile. */
public record ProjectCredit(UUID ideaId, String title, IdeaStatus status, String roleTitle, TeamRole teamRole,
        Instant joinedAt) {
}
