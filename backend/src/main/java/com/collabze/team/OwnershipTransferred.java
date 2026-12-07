package com.collabze.team;

import java.util.UUID;

/** The owner handed the idea and its team to another member. */
public record OwnershipTransferred(UUID teamId, UUID ideaId, String teamName, UUID fromUserId, UUID toUserId) {
}
