package com.collabze.common.error;

/**
 * The resource does not exist, or the caller is not allowed to know it exists.
 * Private team resources answer non-members with 404 rather than 403 so their existence is not leaked.
 */
public class NotFoundException extends RuntimeException {

    public NotFoundException(String message) {
        super(message);
    }
}
