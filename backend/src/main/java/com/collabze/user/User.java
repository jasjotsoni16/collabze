package com.collabze.user;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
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

    private String bio;

    @Column(name = "avatar_key")
    private String avatarKey;

    @Column(name = "github_url")
    private String githubUrl;

    @Column(name = "portfolio_url")
    private String portfolioUrl;

    @ElementCollection
    @CollectionTable(name = "user_skills", joinColumns = @JoinColumn(name = "user_id"))
    private Set<UserSkill> skills = new HashSet<>();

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

    /** @param avatarUrl public URL for {@link #getAvatarKey()}, resolved by the caller (entities do not see beans) */
    UserAccount toAccount(String avatarUrl) {
        return new UserAccount(id, email, username, displayName, avatarUrl, timezone, hoursPerWeek,
                emailVerifiedAt != null, onboardedAt != null);
    }

    void updateProfile(String displayName, String bio, String githubUrl, String portfolioUrl) {
        this.displayName = displayName;
        this.bio = bio;
        this.githubUrl = githubUrl;
        this.portfolioUrl = portfolioUrl;
    }

    void replaceSkills(Collection<UserSkill> newSkills) {
        // retainAll + addAll: Hibernate then deletes and inserts only the rows that changed.
        skills.retainAll(newSkills);
        skills.addAll(newSkills);
    }

    /** @return the previous key, so the caller can delete the old file */
    String replaceAvatarKey(String newKey) {
        String previous = avatarKey;
        avatarKey = newKey;
        return previous;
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

    String getUsername() {
        return username;
    }

    String getDisplayName() {
        return displayName;
    }

    String getBio() {
        return bio;
    }

    String getAvatarKey() {
        return avatarKey;
    }

    String getGithubUrl() {
        return githubUrl;
    }

    String getPortfolioUrl() {
        return portfolioUrl;
    }

    String getTimezone() {
        return timezone;
    }

    Integer getHoursPerWeek() {
        return hoursPerWeek;
    }

    Set<UserSkill> getSkills() {
        return skills;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
