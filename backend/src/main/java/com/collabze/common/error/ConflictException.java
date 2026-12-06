package com.collabze.common.error;

/**
 * The request is valid but clashes with the current state, for example applying to a role that is already full.
 */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
