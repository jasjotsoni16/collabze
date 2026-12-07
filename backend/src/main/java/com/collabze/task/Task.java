package com.collabze.task;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.UuidGenerator;

/** A card on a team's board. Package-private: other modules see {@link TaskView} and the task events. */
@Entity
@Table(name = "tasks")
class Task {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "team_id", nullable = false, updatable = false)
    private UUID teamId;

    @Column(nullable = false, updatable = false)
    private int number;

    @Column(nullable = false)
    private String title;

    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TaskStatus status;

    @Column(name = "assignee_id")
    private UUID assigneeId;

    @Column(name = "created_by", updatable = false)
    private UUID createdBy;

    @Column(nullable = false)
    private String position;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Task() {
    }

    Task(UUID teamId, int number, TaskDraft draft, TaskStatus status, String position, UUID createdBy, Instant now) {
        this.teamId = teamId;
        this.number = number;
        this.status = status;
        this.position = position;
        this.createdBy = createdBy;
        this.createdAt = now;
        apply(draft, now);
    }

    void apply(TaskDraft draft, Instant now) {
        this.title = draft.title();
        this.description = draft.description();
        this.assigneeId = draft.assigneeId();
        this.dueDate = draft.dueDate();
        this.updatedAt = now;
    }

    void moveTo(TaskStatus status, String position, Instant now) {
        this.status = status;
        this.position = position;
        this.updatedAt = now;
    }

    void unassign(Instant now) {
        this.assigneeId = null;
        this.updatedAt = now;
    }

    UUID getId() {
        return id;
    }

    UUID getTeamId() {
        return teamId;
    }

    int getNumber() {
        return number;
    }

    String getTitle() {
        return title;
    }

    String getDescription() {
        return description;
    }

    TaskStatus getStatus() {
        return status;
    }

    UUID getAssigneeId() {
        return assigneeId;
    }

    UUID getCreatedBy() {
        return createdBy;
    }

    String getPosition() {
        return position;
    }

    LocalDate getDueDate() {
        return dueDate;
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
}
