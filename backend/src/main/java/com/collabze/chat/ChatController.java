package com.collabze.chat;

import com.collabze.common.web.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class ChatController {

    private final ChatService chat;

    ChatController(ChatService chat) {
        this.chat = chat;
    }

    /** Newest first, 50 at a time; {@code before} is the oldest id already shown. Members only. */
    @GetMapping("/teams/{teamId}/messages")
    ChatMessageView.Page history(@PathVariable UUID teamId, @CurrentUserId UUID userId,
            @RequestParam(required = false) UUID before) {
        return chat.history(teamId, userId, before);
    }

    @PostMapping("/teams/{teamId}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    ChatMessageView send(@PathVariable UUID teamId, @CurrentUserId UUID userId,
            @Valid @RequestBody MessageRequest request) {
        return chat.send(teamId, userId, request.body());
    }

    @PatchMapping("/teams/{teamId}/messages/{messageId}")
    ChatMessageView edit(@PathVariable UUID teamId, @PathVariable UUID messageId, @CurrentUserId UUID userId,
            @Valid @RequestBody MessageRequest request) {
        return chat.edit(teamId, messageId, userId, request.body());
    }

    @DeleteMapping("/teams/{teamId}/messages/{messageId}")
    ResponseEntity<Void> delete(@PathVariable UUID teamId, @PathVariable UUID messageId,
            @CurrentUserId UUID userId) {
        chat.delete(teamId, messageId, userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/teams/{teamId}/messages/read")
    ResponseEntity<Void> markRead(@PathVariable UUID teamId, @CurrentUserId UUID userId) {
        chat.markRead(teamId, userId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me/chat/unread")
    List<ChatMessageView.Unread> unread(@CurrentUserId UUID userId) {
        return chat.unread(userId);
    }

    record MessageRequest(
            @NotBlank(message = "Write a message first.")
            @Size(max = 4000, message = "Keep messages under 4,000 characters.") String body) {
    }
}
