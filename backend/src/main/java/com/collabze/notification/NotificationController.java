package com.collabze.notification;

import com.collabze.common.web.CurrentUserId;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/me/notifications")
class NotificationController {

    private final NotificationService notifications;

    NotificationController(NotificationService notifications) {
        this.notifications = notifications;
    }

    /** Newest first, 20 at a time; {@code before} is the last id of the previous page. */
    @GetMapping
    NotificationView.Page list(@CurrentUserId UUID userId, @RequestParam(required = false) UUID before) {
        return notifications.list(userId, before);
    }

    @GetMapping("/unread-count")
    NotificationView.UnreadCount unreadCount(@CurrentUserId UUID userId) {
        return new NotificationView.UnreadCount(notifications.unreadCount(userId));
    }

    @PostMapping("/{id}/read")
    ResponseEntity<Void> markRead(@PathVariable UUID id, @CurrentUserId UUID userId) {
        notifications.markRead(id, userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/read-all")
    ResponseEntity<Void> markAllRead(@CurrentUserId UUID userId) {
        notifications.markAllRead(userId);
        return ResponseEntity.noContent().build();
    }
}
