package com.collabze.support;

import com.collabze.common.mail.Mailer;
import com.collabze.common.mail.OutgoingEmail;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Captures outgoing email in integration tests so they can follow verification and reset links. */
public class RecordingMailer implements Mailer {

    private static final Pattern TOKEN = Pattern.compile("#token=([A-Za-z0-9_-]+)");

    private final List<OutgoingEmail> sent = new CopyOnWriteArrayList<>();

    @Override
    public void send(OutgoingEmail email) {
        sent.add(email);
    }

    /** All emails sent to this address, oldest first. */
    public List<OutgoingEmail> sentTo(String address) {
        return sent.stream().filter(email -> email.to().equalsIgnoreCase(address)).toList();
    }

    public Optional<OutgoingEmail> lastTo(String address) {
        List<OutgoingEmail> emails = sentTo(address);
        return emails.isEmpty() ? Optional.empty() : Optional.of(emails.getLast());
    }

    /** The token from the link in the most recent email to this address. */
    public String lastTokenFor(String address) {
        OutgoingEmail email = lastTo(address).orElseThrow(() -> new AssertionError("No email sent to " + address));
        Matcher matcher = TOKEN.matcher(email.text());
        if (!matcher.find()) {
            throw new AssertionError("No token link in email: " + email.subject());
        }
        return matcher.group(1);
    }
}
