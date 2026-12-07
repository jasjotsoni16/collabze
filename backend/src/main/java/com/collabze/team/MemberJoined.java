package com.collabze.team;

import java.util.UUID;

/** A member joined a team (accepted by the owner). Not published for the owner, who is there from the start. */
public record MemberJoined(UUID teamId, UUID ideaId, String teamName, UUID userId, String roleTitle, UUID acceptedBy) {
}
