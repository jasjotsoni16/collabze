package com.collabze.idea;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.util.Objects;
import java.util.UUID;

/** One row of {@code idea_skills}: a skill in the planned stack, or one of the owner's strengths. */
@Embeddable
class IdeaSkill {

    enum Kind { STACK, OWNER }

    @Column(name = "skill_id", nullable = false)
    private UUID skillId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Kind kind;

    protected IdeaSkill() {
        // for JPA
    }

    IdeaSkill(UUID skillId, Kind kind) {
        this.skillId = skillId;
        this.kind = kind;
    }

    UUID skillId() {
        return skillId;
    }

    Kind kind() {
        return kind;
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof IdeaSkill that && skillId.equals(that.skillId) && kind == that.kind;
    }

    @Override
    public int hashCode() {
        return Objects.hash(skillId, kind);
    }
}
