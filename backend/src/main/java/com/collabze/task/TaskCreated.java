package com.collabze.task;

import java.time.Instant;
import java.util.UUID;

/** A card was added to a team's board, possibly already assigned ({@code assigneeId} may be null). */
public record TaskCreated(UUID teamId, UUID taskId, int number, String title, UUID assigneeId, UUID createdBy,
        Instant occurredAt) {
}
