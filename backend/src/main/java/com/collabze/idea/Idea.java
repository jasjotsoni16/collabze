package com.collabze.idea;

import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.hibernate.annotations.UuidGenerator;

/** An idea post. Package-private: other modules use {@link IdeaService} and its records. */
@Entity
@Table(name = "ideas")
class Idea {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String summary;

    private String details;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private IdeaStage stage;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private IdeaStatus status;

    @Column(name = "owner_role", nullable = false)
    private String ownerRole;

    @Column(name = "hours_per_week", nullable = false)
    private int hoursPerWeek;

    @Column(name = "duration_weeks", nullable = false)
    private int durationWeeks;

    @Column(name = "timezone_from")
    private Integer timezoneFrom;

    @Column(name = "timezone_to")
    private Integer timezoneTo;

    /** Copy of the role titles for the generated search column (see V4__ideas.sql). */
    @Column(name = "role_titles", nullable = false)
    private String roleTitles = "";

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** Set by {@link #touch} on every change, which also makes JPA bump {@code version} for role-only edits. */
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @OneToMany(mappedBy = "idea", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<IdeaRole> roles = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "idea_skills", joinColumns = @JoinColumn(name = "idea_id"))
    private Set<IdeaSkill> skills = new HashSet<>();

    protected Idea() {
        // for JPA
    }

    Idea(UUID ownerId, Instant now) {
        this.ownerId = ownerId;
        this.status = IdeaStatus.OPEN;
        this.createdAt = now;
        this.updatedAt = now;
    }

    void touch(Instant now) {
        this.updatedAt = now;
    }

    void describe(String title, String summary, String details, IdeaStage stage, String ownerRole) {
        this.title = title;
        this.summary = summary;
        this.details = details;
        this.stage = stage;
        this.ownerRole = ownerRole;
    }

    void commit(int hoursPerWeek, int durationWeeks, Integer timezoneFrom, Integer timezoneTo) {
        this.hoursPerWeek = hoursPerWeek;
        this.durationWeeks = durationWeeks;
        this.timezoneFrom = timezoneFrom;
        this.timezoneTo = timezoneTo;
    }

    void replaceSkills(IdeaSkill.Kind kind, Set<UUID> skillIds) {
        skills.removeIf(skill -> skill.kind() == kind && !skillIds.contains(skill.skillId()));
        skillIds.forEach(skillId -> skills.add(new IdeaSkill(skillId, kind)));
    }

    /** Must be called after any change to the roles, so search sees the new titles. */
    void refreshRoleTitles() {
        roleTitles = roles.stream().map(IdeaRole::getTitle).collect(Collectors.joining(" "));
    }

    /** A new owner takes over the idea, doing {@code ownerRole} on the team. */
    void handOver(UUID newOwnerId, String ownerRole) {
        this.ownerId = newOwnerId;
        this.ownerRole = ownerRole;
    }

    void changeStatus(IdeaStatus status) {
        this.status = status;
    }

    List<UUID> skillIds(IdeaSkill.Kind kind) {
        return skills.stream().filter(skill -> skill.kind() == kind).map(IdeaSkill::skillId).toList();
    }

    UUID getId() {
        return id;
    }

    UUID getOwnerId() {
        return ownerId;
    }

    String getTitle() {
        return title;
    }

    String getSummary() {
        return summary;
    }

    String getDetails() {
        return details;
    }

    IdeaStage getStage() {
        return stage;
    }

    IdeaStatus getStatus() {
        return status;
    }

    String getOwnerRole() {
        return ownerRole;
    }

    int getHoursPerWeek() {
        return hoursPerWeek;
    }

    int getDurationWeeks() {
        return durationWeeks;
    }

    Integer getTimezoneFrom() {
        return timezoneFrom;
    }

    Integer getTimezoneTo() {
        return timezoneTo;
    }

    long getVersion() {
        return version;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }

    List<IdeaRole> getRoles() {
        return roles;
    }
}
