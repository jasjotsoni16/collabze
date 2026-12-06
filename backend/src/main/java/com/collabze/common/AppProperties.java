package com.collabze.common;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Settings shared by several modules.
 *
 * @param frontendUrl origin of the web app, e.g. {@code https://collabze.vercel.app}; used for links in emails
 *                    and as the only allowed {@code Origin} for cookie-based requests
 */
@Validated
@ConfigurationProperties("app")
public record AppProperties(@NotBlank String frontendUrl) {

    /** {@code frontendUrl} without a trailing slash, ready to append a path. */
    public String frontendBase() {
        return frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
    }
}
