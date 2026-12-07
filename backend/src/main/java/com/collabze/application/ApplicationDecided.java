package com.collabze.application;

import java.util.UUID;

/**
 * The owner accepted or declined an application. {@code teamId} is set when accepted.
 */
public record ApplicationDecided(UUID applicationId, UUID ideaId, String ideaTitle, UUID ownerId, UUID applicantId,
        String roleTitle, ApplicationStatus status, UUID teamId) {

    public boolean accepted() {
        return status == ApplicationStatus.ACCEPTED;
    }
}
