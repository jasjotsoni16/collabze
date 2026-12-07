package com.collabze.safety;

import com.collabze.common.web.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class SafetyController {

    private final SafetyService safety;

    SafetyController(SafetyService safety) {
        this.safety = safety;
    }

    /** 202 whether or not this person had reported it before. */
    @PostMapping("/reports")
    ResponseEntity<Void> report(@CurrentUserId UUID userId, @Valid @RequestBody ReportRequest request) {
        safety.report(userId, request.targetType(), request.targetId(), request.reason(), request.details());
        return ResponseEntity.accepted().build();
    }

    @GetMapping("/me/blocks")
    List<BlockedPerson> blocks(@CurrentUserId UUID userId) {
        return safety.blocks(userId);
    }

    @PutMapping("/me/blocks/{blockedId}")
    ResponseEntity<Void> block(@CurrentUserId UUID userId, @PathVariable UUID blockedId) {
        safety.block(userId, blockedId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/me/blocks/{blockedId}")
    ResponseEntity<Void> unblock(@CurrentUserId UUID userId, @PathVariable UUID blockedId) {
        safety.unblock(userId, blockedId);
        return ResponseEntity.noContent().build();
    }

    record ReportRequest(
            @NotNull(message = "Say what you are reporting.") ReportTarget targetType,
            @NotNull(message = "Say what you are reporting.") UUID targetId,
            @NotNull(message = "Pick a reason.") ReportReason reason,
            @Size(max = 1000, message = "Keep the note under 1,000 characters.") String details) {
    }
}
