package com.collabze.team;

import java.util.UUID;

/**
 * A member is no longer on the team: they left, or the owner removed them ({@code removedBy} is then set).
 */
public record MemberDeparted(UUID teamId, UUID ideaId, String teamName, UUID userId, String roleTitle,
        UUID removedBy) {

    public boolean removed() {
        return removedBy != null;
    }
}
