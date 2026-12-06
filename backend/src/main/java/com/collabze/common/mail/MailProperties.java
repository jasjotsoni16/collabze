package com.collabze.common.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param brevoApiKey Brevo API key; blank means "log emails to the console" (not allowed in prod)
 * @param from        sender address verified in Brevo
 * @param fromName    sender display name
 */
@ConfigurationProperties("app.mail")
public record MailProperties(String brevoApiKey, String from, String fromName) {

    boolean brevoEnabled() {
        return brevoApiKey != null && !brevoApiKey.isBlank();
    }
}
