package com.collabze.idea;

import java.util.List;
import java.util.UUID;

/**
 * Everything an owner fills in to post or edit an idea. Already validated for shape by the controller;
 * {@link IdeaService} checks what needs the database (skills exist, roles belong to the idea).
 */
public record IdeaDraft(
        String title,
        String summary,
        String details,
        IdeaStage stage,
        String ownerRole,
        List<UUID> ownerSkillIds,
        List<RoleDraft> roles,
        List<UUID> stackSkillIds,
        int hoursPerWeek,
        int durationWeeks,
        Integer timezoneFrom,
        Integer timezoneTo) {

    /** @param id null for a new role; an existing role's id to keep it (and its members) */
    public record RoleDraft(UUID id, String title, String description, int slots, List<UUID> skillIds) {
    }
}
