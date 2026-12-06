package com.collabze.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.UuidGenerator;

/**
 * A Collabze account. Package-private: other modules work with {@link UserAccount} through
 * {@link UserService}, never with the entity, so the table can change without breaking them.
 */
@Entity
@Table(name = "users")
class User {

    /** Time-ordered UUIDv7: new rows land at the end of the primary-key index instead of at random pages. */
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private String username;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    private String timezone;

    @Column(name = "hours_per_week")
    private Integer hoursPerWeek;

    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    @Column(name = "onboarded_at")
    private Instant onboardedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected User() {
        // for JPA
    }

    User(String email, String username, String displayName, String passwordHash) {
        this.email = email;
        this.username = username;
        this.displayName = displayName;
        this.passwordHash = passwordHash;
    }

    UserAccount toAccount() {
        return new UserAccount(id, email, username, displayName, timezone, hoursPerWeek,
                emailVerifiedAt != null, onboardedAt != null);
    }

    void markEmailVerified(Instant now) {
        if (emailVerifiedAt == null) {
            emailVerifiedAt = now;
        }
    }

    void completeOnboarding(String timezone, int hoursPerWeek, Instant now) {
        this.timezone = timezone;
        this.hoursPerWeek = hoursPerWeek;
        if (onboardedAt == null) {
            onboardedAt = now;
        }
    }

    void changePasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    UUID getId() {
        return id;
    }

    String getPasswordHash() {
        return passwordHash;
    }

    boolean isEmailVerified() {
        return emailVerifiedAt != null;
    }
}
