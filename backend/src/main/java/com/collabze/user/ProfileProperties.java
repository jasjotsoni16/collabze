package com.collabze.user;

import com.collabze.common.ratelimit.RateLimit;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Profile settings ({@code app.profile.*}).
 *
 * @param avatarUploadLimit uploads allowed per user; decoding images costs CPU, so this is kept low
 */
@Validated
@ConfigurationProperties("app.profile")
record ProfileProperties(@Valid @NotNull RateLimit avatarUploadLimit) {
}
