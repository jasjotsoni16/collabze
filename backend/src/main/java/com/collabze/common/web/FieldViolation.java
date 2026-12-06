package com.collabze.common.web;

/**
 * One invalid input field, returned in the {@code errors} property of a 400 problem response
 * so the frontend can show the message next to the right form field.
 */
public record FieldViolation(String field, String message) {
}
