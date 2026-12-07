package com.collabze.application;

import com.collabze.application.ApplicationViews.Inbox;
import com.collabze.application.ApplicationViews.Received;
import com.collabze.application.ApplicationViews.Sent;
import com.collabze.common.web.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class ApplicationController {

    private final ApplicationService applications;

    ApplicationController(ApplicationService applications) {
        this.applications = applications;
    }

    @PostMapping("/ideas/{ideaId}/applications")
    ResponseEntity<Sent> apply(@PathVariable UUID ideaId, @CurrentUserId UUID userId,
            @Valid @RequestBody ApplyRequest request) {
        Sent sent = applications.apply(userId, ideaId, request.roleId(), request.message());
        return ResponseEntity.created(URI.create("/api/v1/me/applications")).body(sent);
    }

    /** The owner's view of who applied. Anyone else gets 404. */
    @GetMapping("/ideas/{ideaId}/applications")
    List<Received> received(@PathVariable UUID ideaId, @CurrentUserId UUID userId) {
        return applications.received(ideaId, userId);
    }

    @PostMapping("/applications/{id}/accept")
    Received accept(@PathVariable UUID id, @CurrentUserId UUID userId) {
        return applications.accept(id, userId);
    }

    @PostMapping("/applications/{id}/reject")
    Received reject(@PathVariable UUID id, @CurrentUserId UUID userId) {
        return applications.reject(id, userId);
    }

    @PostMapping("/applications/{id}/withdraw")
    Sent withdraw(@PathVariable UUID id, @CurrentUserId UUID userId) {
        return applications.withdraw(id, userId);
    }

    @GetMapping("/me/applications")
    List<Sent> mine(@CurrentUserId UUID userId) {
        return applications.sentBy(userId);
    }

    /** My live ideas with applications waiting. */
    @GetMapping("/me/inbox")
    List<Inbox> inbox(@CurrentUserId UUID userId) {
        return applications.inbox(userId);
    }

    record ApplyRequest(
            @NotNull(message = "Choose a role.") UUID roleId,
            @NotBlank(message = "Write a short note to the owner.")
            @Size(min = 20, max = 1000, message = "Use 20 to 1,000 characters.") String message) {
    }
}
