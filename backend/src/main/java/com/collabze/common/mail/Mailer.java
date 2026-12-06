package com.collabze.common.mail;

/**
 * Sends transactional email. Production uses {@link BrevoMailer}; development and tests use {@link LoggingMailer},
 * which prints the message (including any links) to the console instead.
 */
public interface Mailer {

    /** @throws MailDeliveryException if the provider rejects the message or cannot be reached */
    void send(OutgoingEmail email);
}
