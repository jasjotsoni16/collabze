package com.collabze.common.web;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a {@code UUID} controller parameter that receives the signed-in user's id (the JWT subject).
 * Only valid on endpoints that require authentication.
 *
 * <pre>{@code
 * @GetMapping("/api/v1/me")
 * UserAccount me(@CurrentUserId UUID userId) { ... }
 * }</pre>
 */
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface CurrentUserId {
}
