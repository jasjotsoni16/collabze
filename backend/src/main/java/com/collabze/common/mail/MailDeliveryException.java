package com.collabze.common.mail;

/** The email provider rejected a message or could not be reached. */
public class MailDeliveryException extends RuntimeException {

    public MailDeliveryException(String message, Throwable cause) {
        super(message, cause);
    }
}
