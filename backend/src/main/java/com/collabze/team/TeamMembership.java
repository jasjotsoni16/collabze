package com.collabze.team;

import java.util.UUID;

/** Proof that a user is a current member of a team, returned by {@link TeamAccessService}. */
public record TeamMembership(UUID teamId, UUID ideaId, UUID userId, TeamRole teamRole) {

    public boolean isOwner() {
        return teamRole == TeamRole.OWNER;
    }
}
