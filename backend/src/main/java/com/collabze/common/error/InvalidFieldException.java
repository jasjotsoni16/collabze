package com.collabze.common.error;

/**
 * One input failed a rule that Bean Validation cannot express (it needs the database or a hash check),
 * e.g. "current password is incorrect". Returned like a validation failure: 400 with {@code errors}.
 */
public class InvalidFieldException extends RuntimeException {

    private final String field;

    public InvalidFieldException(String field, String message) {
        super(message);
        this.field = field;
    }

    public String field() {
        return field;
    }
}
