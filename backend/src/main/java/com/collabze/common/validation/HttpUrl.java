package com.collabze.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;

/**
 * An absolute {@code http} or {@code https} URL with a real host name (it contains a dot), no embedded credentials
 * and no whitespace. Rejects {@code javascript:} and other schemes that would be dangerous in a link.
 * {@code null} and the empty string are valid (an optional field left empty).
 */
@Documented
@Constraint(validatedBy = HttpUrl.Validator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface HttpUrl {

    String message() default "Enter a full link starting with https://";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<HttpUrl, String> {

        @Override
        public boolean isValid(String value, ConstraintValidatorContext context) {
            return value == null || value.isEmpty() || isHttpUrl(value);
        }

        static boolean isHttpUrl(String value) {
            if (value.isBlank() || value.chars().anyMatch(Character::isWhitespace)) {
                return false;
            }
            try {
                URI uri = new URI(value);
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
                String host = uri.getHost();
                return (scheme.equals("http") || scheme.equals("https"))
                        && host != null && host.contains(".") && !host.startsWith(".") && !host.endsWith(".")
                        && uri.getRawUserInfo() == null;
            } catch (URISyntaxException ex) {
                return false;
            }
        }
    }
}
