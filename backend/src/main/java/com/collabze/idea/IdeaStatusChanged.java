package com.collabze.idea;

import java.util.UUID;

/** The owner moved the idea to another status (stop recruiting, recruit again, shipped, closed, reopened). */
public record IdeaStatusChanged(UUID ideaId, String title, UUID ownerId, IdeaStatus from, IdeaStatus to) {
}
