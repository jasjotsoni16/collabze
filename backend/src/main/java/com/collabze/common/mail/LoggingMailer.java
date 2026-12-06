package com.collabze.common.mail;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Development and test stand-in: writes the email to the log so you can click verification and reset links
 * without an email provider. {@link MailConfig} never uses it in the prod profile, because the links are secrets.
 */
class LoggingMailer implements Mailer {

    private static final Logger log = LoggerFactory.getLogger(LoggingMailer.class);

    @Override
    public void send(OutgoingEmail email) {
        log.info("""

                ---- Email (not sent: no BREVO_API_KEY) ----
                To:      {}
                Subject: {}

                {}
                --------------------------------------------""", email.to(), email.subject(), email.text());
    }
}
