package com.collabze.application;

import java.util.UUID;

/** Someone applied for a role; published after the application is stored. */
public record ApplicationSubmitted(UUID applicationId, UUID ideaId, String ideaTitle, UUID ownerId, UUID applicantId,
        String roleTitle) {
}
