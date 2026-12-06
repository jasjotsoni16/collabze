package com.collabze.user;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.util.Objects;
import java.util.UUID;

/** One row of {@code user_skills}. Equal when skill and level match, so a level change is a replace. */
@Embeddable
class UserSkill {

    @Column(name = "skill_id", nullable = false)
    private UUID skillId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SkillLevel level;

    protected UserSkill() {
        // for JPA
    }

    UserSkill(UUID skillId, SkillLevel level) {
        this.skillId = skillId;
        this.level = level;
    }

    UUID skillId() {
        return skillId;
    }

    SkillLevel level() {
        return level;
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof UserSkill that && skillId.equals(that.skillId) && level == that.level;
    }

    @Override
    public int hashCode() {
        return Objects.hash(skillId, level);
    }
}
