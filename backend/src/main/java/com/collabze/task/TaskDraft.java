package com.collabze.task;

import java.time.LocalDate;
import java.util.UUID;

/** The fields a member types: everything but status and place, which change by moving the card. */
public record TaskDraft(String title, String description, UUID assigneeId, LocalDate dueDate) {

    public TaskDraft {
        title = title.strip();
        description = description == null || description.isBlank() ? null : description.strip();
    }
}
