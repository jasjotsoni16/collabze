package com.collabze.user;

import com.collabze.skill.SkillCategory;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * What anyone can see about a member. Deliberately has no email: emails stay private (see decision D33).
 *
 * @param avatarUrl   null when the member has not uploaded a picture
 * @param skills      highest level first, then by name
 * @param memberSince when the account was created
 */
public record Profile(
        UUID id,
        String username,
        String displayName,
        String bio,
        String avatarUrl,
        String githubUrl,
        String portfolioUrl,
        String timezone,
        Integer hoursPerWeek,
        List<ProfileSkill> skills,
        Instant memberSince) {

    public record ProfileSkill(UUID id, String name, String slug, SkillCategory category, SkillLevel level) {
    }
}
