package com.collabze.task;

import com.collabze.common.web.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/teams/{teamId}/tasks")
class TaskController {

    private final TaskService tasks;

    TaskController(TaskService tasks) {
        this.tasks = tasks;
    }

    /** The whole board, in rank order. Members only. */
    @GetMapping
    List<TaskView> board(@PathVariable UUID teamId, @CurrentUserId UUID userId) {
        return tasks.board(teamId, userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TaskView create(@PathVariable UUID teamId, @CurrentUserId UUID userId, @Valid @RequestBody CreateRequest request) {
        return tasks.create(teamId, userId, request.draft(), request.status());
    }

    /** Saves an edit made from {@code version}; 409 {@code stale_version} if someone saved in between. */
    @PatchMapping("/{taskId}")
    TaskView update(@PathVariable UUID teamId, @PathVariable UUID taskId, @CurrentUserId UUID userId,
            @Valid @RequestBody UpdateRequest request) {
        return tasks.update(teamId, taskId, userId, request.version(), request.draft(), request.status());
    }

    /** Drag and drop: the column and the cards just above ({@code previousId}) and below ({@code nextId}). */
    @PostMapping("/{taskId}/move")
    TaskView move(@PathVariable UUID teamId, @PathVariable UUID taskId, @CurrentUserId UUID userId,
            @Valid @RequestBody MoveRequest request) {
        return tasks.move(teamId, taskId, userId, request.version(), request.status(), request.previousId(),
                request.nextId());
    }

    @DeleteMapping("/{taskId}")
    ResponseEntity<Void> delete(@PathVariable UUID teamId, @PathVariable UUID taskId, @CurrentUserId UUID userId) {
        tasks.delete(teamId, taskId, userId);
        return ResponseEntity.noContent().build();
    }

    record CreateRequest(
            @NotBlank(message = "Give the task a title.")
            @Size(max = 200, message = "Keep the title under 200 characters.") String title,
            @Size(max = 5000, message = "Keep the description under 5,000 characters.") String description,
            UUID assigneeId,
            LocalDate dueDate,
            TaskStatus status) {

        TaskDraft draft() {
            return new TaskDraft(title, description, assigneeId, dueDate);
        }
    }

    record UpdateRequest(
            @NotNull(message = "Send the version you edited.") Long version,
            @NotBlank(message = "Give the task a title.")
            @Size(max = 200, message = "Keep the title under 200 characters.") String title,
            @Size(max = 5000, message = "Keep the description under 5,000 characters.") String description,
            UUID assigneeId,
            LocalDate dueDate,
            TaskStatus status) {

        TaskDraft draft() {
            return new TaskDraft(title, description, assigneeId, dueDate);
        }
    }

    record MoveRequest(
            @NotNull(message = "Send the version you moved.") Long version,
            @NotNull(message = "Pick a column.") TaskStatus status,
            UUID previousId,
            UUID nextId) {
    }
}
