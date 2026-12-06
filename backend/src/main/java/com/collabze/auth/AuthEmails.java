package com.collabze.auth;

import com.collabze.common.AppProperties;
import com.collabze.common.mail.Mailer;
import com.collabze.common.mail.OutgoingEmail;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.util.HtmlUtils;

/**
 * Writes and sends the account emails.
 * <p>
 * <b>After commit:</b> an email is sent only once the transaction that created its token has committed, so nobody
 * receives a link whose token was rolled back. We register a transaction callback instead of publishing a Spring
 * event because the Modulith event registry would persist the event, and with it the raw token, to the database.
 * <p>
 * <b>Links use the URL fragment</b> ({@code #token=...}): browsers never send the fragment to a server, so tokens
 * do not end up in hosting or proxy access logs.
 * <p>
 * A failed send is logged and swallowed: the account change already committed, and every email can be requested
 * again from the UI ("resend verification", "forgot password").
 */
@Component
class AuthEmails {

    private static final Logger log = LoggerFactory.getLogger(AuthEmails.class);

    private final Mailer mailer;
    private final AppProperties app;

    AuthEmails(Mailer mailer, AppProperties app) {
        this.mailer = mailer;
        this.app = app;
    }

    void sendVerification(String to, String displayName, String token) {
        String link = app.frontendBase() + "/verify-email#token=" + token;
        sendAfterCommit(compose(to, "Confirm your email for Collabze",
                "Hi " + displayName + ",",
                "Confirm your email address to finish creating your Collabze account. The link works for 24 hours.",
                "Confirm email", link,
                "If you did not sign up for Collabze, you can ignore this email."));
    }

    void sendPasswordReset(String to, String displayName, String token) {
        String link = app.frontendBase() + "/reset-password#token=" + token;
        sendAfterCommit(compose(to, "Reset your Collabze password",
                "Hi " + displayName + ",",
                "Someone asked to reset the password for your Collabze account. The link works for 30 minutes "
                        + "and can be used once.",
                "Choose a new password", link,
                "If this was not you, ignore this email. Your password stays the same."));
    }

    /** Sent instead of a verification email when someone signs up with an address that already has an account. */
    void sendAlreadyRegistered(String to, String displayName) {
        String link = app.frontendBase() + "/login";
        sendAfterCommit(compose(to, "You already have a Collabze account",
                "Hi " + displayName + ",",
                "Someone tried to create a Collabze account with this email address, but you already have one. "
                        + "Sign in instead, or reset your password from the sign-in page if you forgot it.",
                "Sign in", link,
                "If this was not you, no action is needed. Nothing about your account changed."));
    }

    private void sendAfterCommit(OutgoingEmail email) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    deliver(email);
                }
            });
        } else {
            deliver(email);
        }
    }

    private void deliver(OutgoingEmail email) {
        try {
            mailer.send(email);
        } catch (RuntimeException ex) {
            log.error("Could not send email '{}'", email.subject(), ex);
        }
    }

    private static OutgoingEmail compose(String to, String subject, String greeting, String body,
            String action, String link, String footer) {
        String text = greeting + "\n\n" + body + "\n\n" + action + ": " + link + "\n\n" + footer + "\n\n— Collabze";
        String html = """
                <div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;\
                line-height:1.6;color:#2b2722;max-width:480px">
                  <p>%s</p>
                  <p>%s</p>
                  <p style="margin:28px 0">
                    <a href="%s" style="background:#2456d6;color:#ffffff;text-decoration:none;padding:10px 18px;\
                border-radius:8px;font-weight:600;display:inline-block">%s</a>
                  </p>
                  <p style="font-size:13px;color:#6b645c">Or paste this link into your browser:<br>%s</p>
                  <p style="font-size:13px;color:#6b645c">%s</p>
                  <p style="font-size:13px;color:#6b645c">— Collabze</p>
                </div>
                """.formatted(
                HtmlUtils.htmlEscape(greeting), HtmlUtils.htmlEscape(body), HtmlUtils.htmlEscape(link),
                HtmlUtils.htmlEscape(action), HtmlUtils.htmlEscape(link), HtmlUtils.htmlEscape(footer));
        return new OutgoingEmail(to, subject, text, html);
    }
}
