package com.collabze.skill;

import java.util.UUID;

/** A skill as other modules and the client see it. */
public record SkillView(UUID id, String name, String slug, SkillCategory category) {
}
