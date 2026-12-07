package com.collabze.activity;

import com.collabze.common.web.CurrentUserId;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ActivityController {

    private final ActivityService activity;

    ActivityController(ActivityService activity) {
        this.activity = activity;
    }

    /** Members only; newest first, 30 at a time; {@code before} is the last id of the previous page. */
    @GetMapping("/api/v1/teams/{teamId}/activity")
    ActivityView.Page feed(@PathVariable UUID teamId, @CurrentUserId UUID userId,
            @RequestParam(required = false) UUID before) {
        return activity.feed(teamId, userId, before);
    }
}
