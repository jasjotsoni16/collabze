package com.collabze.application;

import com.collabze.common.ratelimit.RateLimit;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** @param submitLimit applications one person may send in the period */
@ConfigurationProperties("app.applications")
record ApplicationProperties(RateLimit submitLimit) {
}
