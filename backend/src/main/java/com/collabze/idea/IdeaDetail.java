package com.collabze.idea;

import com.collabze.skill.SkillView;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * One idea, as the current viewer may see it.
 *
 * @param details null unless {@code viewer.canSeeDetails()}
 * @param version send it back when editing; a stale version is rejected with 409
 */
public record IdeaDetail(
        UUID id,
        String title,
        String summary,
        IdeaStage stage,
        IdeaStatus status,
        IdeaSummary.Owner owner,
        List<IdeaSummary.Role> roles,
        List<SkillView> stack,
        IdeaSummary.Commitment commitment,
        Instant createdAt,
        Instant updatedAt,
        String details,
        Viewer viewer,
        long version) {

    /** What the viewer may do. Members (the owner, and team members once teams exist) see the details. */
    public record Viewer(boolean isOwner, boolean canSeeDetails) {
    }
}
