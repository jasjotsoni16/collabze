package com.collabze.task;

import java.time.Instant;
import java.util.UUID;

/**
 * Someone was given a task (by themselves or another member). {@code onCreation}: it was assigned as it was added,
 * so the activity log already shows it with {@link TaskCreated}.
 */
public record TaskAssigned(UUID teamId, String teamName, UUID taskId, int number, String title, UUID assigneeId,
        UUID assignedBy, boolean onCreation, Instant occurredAt) {
}
