package com.collabze.common.web;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a {@code UUID} controller parameter that receives the signed-in user's id (the JWT subject).
 * On public endpoints use {@code required = false}: the parameter is then {@code null} for anonymous visitors.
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

    /** When false, anonymous requests get {@code null} instead of a 401. */
    boolean required() default true;
}
