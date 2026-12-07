package com.collabze.team;

import com.collabze.idea.IdeaStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** A team as its members see it. Non-members never get one (404). */
public record TeamDetail(UUID id, String name, UUID ideaId, IdeaStatus ideaStatus, List<Member> members,
        Viewer viewer) {

    /** @param inactive no activity for {@link TeamService#INACTIVE_AFTER} days (computed when read) */
    public record Member(UUID userId, String username, String displayName, String avatarUrl, String roleTitle,
            TeamRole teamRole, Instant joinedAt, Instant lastActiveAt, boolean inactive) {
    }

    public record Viewer(boolean isOwner) {
    }
}
