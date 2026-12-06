package com.collabze.common.ratelimit;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;

/** At most {@code capacity} requests per {@code period}, refilled smoothly. Bound from {@code { capacity, period }} in YAML. */
public record RateLimit(@Min(1) int capacity, @NotNull Duration period) {
}
