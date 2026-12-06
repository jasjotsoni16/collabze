package com.collabze.skill;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** Read-only: rows come from Flyway migrations, never from the application. */
@Entity
@Table(name = "skills")
class Skill {

    @Id
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String slug;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SkillCategory category;

    protected Skill() {
        // for JPA
    }

    SkillView toView() {
        return new SkillView(id, name, slug, category);
    }
}
