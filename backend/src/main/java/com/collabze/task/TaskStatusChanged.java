package com.collabze.task;

import java.time.Instant;
import java.util.UUID;

/** A card moved to another column. Reordering inside a column publishes nothing. */
public record TaskStatusChanged(UUID teamId, UUID taskId, int number, String title, TaskStatus from, TaskStatus to,
        UUID changedBy, Instant occurredAt) {
}
