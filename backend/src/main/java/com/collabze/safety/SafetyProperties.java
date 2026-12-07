package com.collabze.safety;

import com.collabze.common.ratelimit.RateLimit;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** @param reportLimit reports one person may send in the period */
@Validated
@ConfigurationProperties("app.safety")
record SafetyProperties(@Valid @NotNull RateLimit reportLimit) {
}
