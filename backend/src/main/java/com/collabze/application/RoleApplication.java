package com.collabze.application;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * Someone asking to fill a role. Named RoleApplication to avoid confusion with Spring's "application" types (D18).
 * The status only changes through {@link ApplicationRepository#decide}, a conditional UPDATE, never through
 * this entity.
 */
@Entity
@Table(name = "applications")
class RoleApplication {

    @Id
    private UUID id;

    @Column(name = "idea_id", nullable = false, updatable = false)
    private UUID ideaId;

    @Column(name = "role_id", nullable = false, updatable = false)
    private UUID roleId;

    @Column(name = "applicant_id", nullable = false, updatable = false)
    private UUID applicantId;

    @Column(nullable = false, updatable = false)
    private String message;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private ApplicationStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "decided_at", insertable = false, updatable = false)
    private Instant decidedAt;

    protected RoleApplication() {
        // for JPA
    }

    RoleApplication(UUID ideaId, UUID roleId, UUID applicantId, String message, Instant now) {
        this.id = UUID.randomUUID();
        this.ideaId = ideaId;
        this.roleId = roleId;
        this.applicantId = applicantId;
        this.message = message;
        this.status = ApplicationStatus.PENDING;
        this.createdAt = now;
    }

    UUID getId() {
        return id;
    }

    UUID getIdeaId() {
        return ideaId;
    }

    UUID getRoleId() {
        return roleId;
    }

    UUID getApplicantId() {
        return applicantId;
    }

    String getMessage() {
        return message;
    }

    ApplicationStatus getStatus() {
        return status;
    }

    Instant getCreatedAt() {
        return createdAt;
    }

    Instant getDecidedAt() {
        return decidedAt;
    }
}
