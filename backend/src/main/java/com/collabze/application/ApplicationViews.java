package com.collabze.application;

import com.collabze.idea.IdeaRef;
import com.collabze.idea.IdeaStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** API records of the application module. */
public final class ApplicationViews {

    private ApplicationViews() {
    }

    /** One of my applications. {@code teamId} is set once accepted, while the team exists. */
    public record Sent(UUID id, UUID ideaId, String ideaTitle, IdeaStatus ideaStatus, UUID roleId, String roleTitle,
            String message, ApplicationStatus status, Instant createdAt, Instant decidedAt, UUID teamId) {
    }

    /**
     * An application as the idea's owner sees it: the person, their availability and which of the role's
     * skills they have.
     */
    public record Received(UUID id, UUID roleId, String roleTitle, Applicant applicant, String message,
            ApplicationStatus status, Instant createdAt, Instant decidedAt) {
    }

    /** @param matchingSkillIds the role's skills the applicant listed on their profile */
    public record Applicant(UUID id, String username, String displayName, String avatarUrl, String timezone,
            Integer hoursPerWeek, List<SkillMatch> skills, List<UUID> matchingSkillIds) {
    }

    public record SkillMatch(UUID id, String name, String level) {
    }

    /** Ideas I own that have applications waiting, for the dashboard. */
    public record Inbox(UUID ideaId, String ideaTitle, long pending) {
    }

    static String roleTitle(IdeaRef idea, UUID roleId) {
        return idea.role(roleId).map(IdeaRef.Role::title).orElse("Removed role");
    }
}
