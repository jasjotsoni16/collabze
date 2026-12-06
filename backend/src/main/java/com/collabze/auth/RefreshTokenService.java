package com.collabze.auth;

import com.collabze.common.error.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Refresh-token rotation with reuse detection.
 * <p>
 * Every refresh revokes the presented token and issues a successor in the same family. A thief who copied an
 * old token and uses it after the real user has refreshed presents a revoked token: we cannot tell who is who,
 * so the whole family is revoked and both must sign in again. The one exception is a short grace window right
 * after a rotation, which absorbs two tabs refreshing at the same moment (the browser shares one cookie).
 */
@Service
class RefreshTokenService {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);

    private final RefreshTokenRepository tokens;
    private final AuthProperties properties;
    private final Clock clock;

    RefreshTokenService(RefreshTokenRepository tokens, AuthProperties properties, Clock clock) {
        this.tokens = tokens;
        this.properties = properties;
        this.clock = clock;
    }

    /** Starts a new family, i.e. a new signed-in session (one per login). Returns the raw token for the cookie. */
    @Transactional
    public String startFamily(UUID userId) {
        return issue(userId, UUID.randomUUID()).raw();
    }

    /**
     * Exchanges a refresh token for a new one.
     *
     * @return the user and the successor's raw value; the successor is empty when this request lost a race
     *         against a concurrent refresh of the same token (the browser already has the winner's cookie)
     * @throws ApiException 401 if the token is unknown, expired, or reused
     */
    @Transactional(noRollbackFor = ApiException.class)
    public Rotation rotate(String rawToken) {
        Instant now = clock.instant();
        RefreshToken current = tokens.findByTokenHash(SecureTokens.hash(rawToken)).orElseThrow(this::invalid);

        if (current.getRevokedAt() != null) {
            if (current.getReplacedById() != null && withinGrace(current.getRevokedAt(), now)) {
                return new Rotation(current.getUserId(), Optional.empty());
            }
            // Revoking must survive the 401 below, hence noRollbackFor on this method.
            int revoked = tokens.revokeFamily(current.getFamilyId(), now);
            log.warn("Refresh token reuse detected: family {} of user {} revoked ({} active tokens)",
                    current.getFamilyId(), current.getUserId(), revoked);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Session ended",
                    "Your session ended for security reasons. Sign in again.", "refresh_reused");
        }
        if (!current.getExpiresAt().isAfter(now)) {
            throw invalid();
        }
        if (tokens.claimForRotation(current.getId(), now) == 0) {
            // A concurrent request rotated this token between our read and our update.
            return new Rotation(current.getUserId(), Optional.empty());
        }
        Issued successor = issue(current.getUserId(), current.getFamilyId());
        tokens.linkSuccessor(current.getId(), successor.id());
        return new Rotation(current.getUserId(), Optional.of(successor.raw()));
    }

    /** Logout: ends the session this token belongs to. Unknown tokens are ignored (logout always succeeds). */
    @Transactional
    public void revokeFamilyOf(String rawToken) {
        tokens.findByTokenHash(SecureTokens.hash(rawToken))
                .ifPresent(token -> tokens.revokeFamily(token.getFamilyId(), clock.instant()));
    }

    /** Signs the user out everywhere, e.g. after a password change or reset. */
    @Transactional
    public void revokeAllForUser(UUID userId) {
        tokens.revokeAllForUser(userId, clock.instant());
    }

    private Issued issue(UUID userId, UUID familyId) {
        String raw = SecureTokens.generate();
        Instant expiresAt = clock.instant().plus(properties.refreshTokenTtl());
        RefreshToken saved = tokens.saveAndFlush(new RefreshToken(userId, familyId, SecureTokens.hash(raw), expiresAt));
        return new Issued(saved.getId(), raw);
    }

    private boolean withinGrace(Instant revokedAt, Instant now) {
        return !now.isAfter(revokedAt.plus(properties.refreshReuseGrace()));
    }

    private ApiException invalid() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Unauthorized", "Sign in to continue.", "refresh_invalid");
    }

    record Rotation(UUID userId, Optional<String> successor) {
    }

    private record Issued(UUID id, String raw) {
    }
}
