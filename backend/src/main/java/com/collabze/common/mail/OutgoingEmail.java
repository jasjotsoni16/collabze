package com.collabze.common.mail;

/** A transactional email to one recipient, with a plain-text and an HTML body. */
public record OutgoingEmail(String to, String subject, String text, String html) {
}
