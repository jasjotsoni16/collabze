package com.collabze.auth;

import com.collabze.auth.EmailToken.Purpose;
import com.collabze.common.error.ApiException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Issues and redeems single-use email links (verify address, reset password). */
@Service
class EmailTokenService {

    private final EmailTokenRepository tokens;
    private final AuthProperties properties;
    private final Clock clock;

    EmailTokenService(EmailTokenRepository tokens, AuthProperties properties, Clock clock) {
        this.tokens = tokens;
        this.properties = properties;
        this.clock = clock;
    }

    /** Replaces any unused link of this kind and returns the new raw token (it goes into the email only). */
    @Transactional
    public String issue(UUID userId, Purpose purpose) {
        tokens.deleteUnused(userId, purpose);
        String raw = SecureTokens.generate();
        Instant expiresAt = clock.instant().plus(ttl(purpose));
        tokens.save(new EmailToken(userId, purpose, SecureTokens.hash(raw), expiresAt));
        return raw;
    }

    /**
     * Uses up a link and returns whose it was.
     *
     * @throws ApiException 400 {@code token_invalid} if the link is unknown, for another purpose, expired or used
     */
    @Transactional
    public UUID consume(String rawToken, Purpose purpose) {
        Instant now = clock.instant();
        EmailToken token = tokens.findByTokenHash(SecureTokens.hash(rawToken))
                .filter(t -> t.getPurpose() == purpose)
                .filter(t -> t.getUsedAt() == null)
                .filter(t -> t.getExpiresAt().isAfter(now))
                .orElseThrow(EmailTokenService::invalid);
        if (tokens.markUsed(token.getId(), now) == 0) {
            throw invalid();
        }
        return token.getUserId();
    }

    private Duration ttl(Purpose purpose) {
        return switch (purpose) {
            case VERIFY_EMAIL -> properties.verifyEmailTtl();
            case RESET_PASSWORD -> properties.resetPasswordTtl();
        };
    }

    private static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "Link expired",
                "This link is invalid or has expired. Request a new one.", "token_invalid");
    }
}
