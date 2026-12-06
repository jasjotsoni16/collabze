package com.collabze.idea;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** A role the owner needs filled. */
@Entity
@Table(name = "idea_roles")
class IdeaRole {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "idea_id", nullable = false, updatable = false)
    private Idea idea;

    @Column(nullable = false)
    private String title;

    private String description;

    @Column(nullable = false)
    private int slots;

    /**
     * Never written through the entity: accepting an application raises it with a conditional UPDATE, so an
     * unrelated save of this row can never overwrite a concurrent change.
     */
    @Column(nullable = false, insertable = false, updatable = false)
    private int filled;

    @Column(nullable = false)
    private int position;

    @ElementCollection
    @CollectionTable(name = "idea_role_skills", joinColumns = @JoinColumn(name = "role_id"))
    @Column(name = "skill_id", nullable = false)
    private Set<UUID> skillIds = new LinkedHashSet<>();

    protected IdeaRole() {
        // for JPA
    }

    IdeaRole(Idea idea) {
        this.idea = idea;
    }

    void update(String title, String description, int slots, int position, Collection<UUID> skillIds) {
        this.title = title;
        this.description = description;
        this.slots = slots;
        this.position = position;
        this.skillIds.retainAll(skillIds);
        this.skillIds.addAll(skillIds);
    }

    UUID getId() {
        return id;
    }

    String getTitle() {
        return title;
    }

    String getDescription() {
        return description;
    }

    int getSlots() {
        return slots;
    }

    int getFilled() {
        return filled;
    }

    Set<UUID> getSkillIds() {
        return skillIds;
    }
}
