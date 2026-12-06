package com.collabze.common.error;

/**
 * The request is valid but clashes with the current state, for example applying to a role that is already full.
 * <p>
 * When the clash is about one input (a username that is taken), pass the field name so the client can show
 * the message next to that field; the response then carries it in {@code errors}, like a validation failure.
 */
public class ConflictException extends RuntimeException {

    private final String field;

    public ConflictException(String message) {
        this(message, null);
    }

    public ConflictException(String message, String field) {
        super(message);
        this.field = field;
    }

    /** The request field the conflict is about, or {@code null}. */
    public String field() {
        return field;
    }
}
