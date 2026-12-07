package com.collabze.team;

import com.collabze.idea.IdeaStatus;
import java.time.Instant;
import java.util.UUID;

/** One of my teams, for "My teams" and the dashboard. */
public record TeamSummary(UUID id, UUID ideaId, String name, IdeaStatus ideaStatus, String roleTitle,
        TeamRole teamRole, int memberCount, Instant joinedAt) {
}
