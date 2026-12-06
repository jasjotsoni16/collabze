package com.collabze.idea;

import com.collabze.common.ratelimit.RateLimit;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Idea settings ({@code app.ideas.*}).
 *
 * @param maxActivePerOwner live ideas (open, forming or in progress) one person may run at once
 * @param createLimit       new ideas per user, against spam
 */
@Validated
@ConfigurationProperties("app.ideas")
record IdeaProperties(@Min(1) int maxActivePerOwner, @Valid @NotNull RateLimit createLimit) {
}
