package com.collabze.task;

import java.time.Instant;
import java.util.UUID;

/** A card was removed from the board. */
public record TaskDeleted(UUID teamId, int number, String title, UUID deletedBy, Instant occurredAt) {
}
