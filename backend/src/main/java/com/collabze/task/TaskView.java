package com.collabze.task;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** A card as members see it. {@code version} goes back with every change (optimistic locking). */
public record TaskView(UUID id, UUID teamId, int number, String title, String description, TaskStatus status,
        Person assignee, Person createdBy, String position, LocalDate dueDate, long version, Instant createdAt,
        Instant updatedAt) {

    public record Person(UUID id, String username, String displayName, String avatarUrl) {
    }

    /** What goes out on {@code /topic/teams/{id}/tasks}; {@code task} is null for a deletion. */
    public record Event(String type, UUID taskId, TaskView task) {

        static Event created(TaskView task) {
            return new Event("created", task.id(), task);
        }

        static Event updated(TaskView task) {
            return new Event("updated", task.id(), task);
        }

        static Event deleted(UUID taskId) {
            return new Event("deleted", taskId, null);
        }
    }
}
