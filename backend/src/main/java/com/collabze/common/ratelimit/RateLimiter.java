package com.collabze.common.ratelimit;

import com.collabze.common.error.TooManyRequestsException;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * In-memory token buckets keyed by action and client (IP or email).
 * <p>
 * In memory is enough for one backend instance; with several instances each would allow the full budget, and
 * the buckets would move to Postgres or Redis (Bucket4j supports both). The map is capped so a flood of
 * distinct keys cannot exhaust memory: when full it is cleared, which at worst resets everyone's budget.
 */
@Component
public class RateLimiter {

    private static final int MAX_KEYS = 50_000;

    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    /** @throws TooManyRequestsException when the budget for {@code key} is used up */
    public void check(String action, String key, RateLimit limit) {
        if (buckets.size() >= MAX_KEYS) {
            buckets.clear();
        }
        Bucket bucket = buckets.computeIfAbsent(action + ':' + key, ignored -> Bucket.builder()
                .addLimit(Bandwidth.builder()
                        .capacity(limit.capacity())
                        .refillGreedy(limit.capacity(), limit.period())
                        .build())
                .build());
        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);
        if (!probe.isConsumed()) {
            throw new TooManyRequestsException(Duration.ofNanos(probe.getNanosToWaitForRefill()));
        }
    }
}
