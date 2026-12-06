package com.collabze.common.storage;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * File storage settings ({@code app.storage.*}).
 *
 * @param localDir folder for uploaded files when they are kept on the server's own disk
 */
@Validated
@ConfigurationProperties("app.storage")
public record StorageProperties(@NotBlank String localDir) {
}
