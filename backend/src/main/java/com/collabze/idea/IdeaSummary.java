package com.collabze.idea;

import com.collabze.skill.SkillView;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** What anyone can see about an idea: cards on Explore and in lists. Never contains the members-only details. */
public record IdeaSummary(
        UUID id,
        String title,
        String summary,
        IdeaStage stage,
        IdeaStatus status,
        Owner owner,
        List<Role> roles,
        List<SkillView> stack,
        Commitment commitment,
        Instant createdAt) {

    /** @param role what the owner will do on the team; {@code strengths} are the skills they bring */
    public record Owner(UUID id, String username, String displayName, String avatarUrl, String role,
            List<SkillView> strengths) {
    }

    public record Role(UUID id, String title, String description, int slots, int filled, List<SkillView> skills) {
    }

    /**
     * What the owner expects from every member.
     *
     * @param timezoneFrom preferred window as whole-hour UTC offsets; both null means any time zone
     */
    public record Commitment(int hoursPerWeek, int durationWeeks, Integer timezoneFrom, Integer timezoneTo) {
    }
}
