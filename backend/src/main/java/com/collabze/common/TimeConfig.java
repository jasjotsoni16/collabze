package com.collabze.common;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Services read the time from an injected {@link Clock} instead of calling {@code Instant.now()} directly,
 * so expiry rules can be unit-tested with a fixed clock.
 */
@Configuration(proxyBeanMethods = false)
class TimeConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
