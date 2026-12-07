package com.collabze.chat;

import com.collabze.common.ratelimit.RateLimit;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** @param sendLimit messages one person may send in the period, across all teams */
@ConfigurationProperties("app.chat")
record ChatProperties(RateLimit sendLimit) {
}
