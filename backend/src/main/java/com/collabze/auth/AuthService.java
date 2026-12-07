package com.collabze.auth;

import com.collabze.auth.AccessTokenService.AccessToken;
import com.collabze.auth.EmailToken.Purpose;
import com.collabze.common.error.ApiException;
import com.collabze.common.error.InvalidFieldException;
import com.collabze.common.ratelimit.RateLimiter;
import com.collabze.user.UserAccount;
import com.collabze.user.UserService;
import com.collabze.user.UserService.LoginCredentials;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Account flows: register, verify email, login, refresh, logout, forgot/reset/change password.
 * <p>
 * <b>No account enumeration:</b> register, resend-verification and forgot-password answer the same way whether or
 * not the email has an account, and login says "email or password is incorrect" for both cases. Usernames are
 * public, so "username taken" is fine to reveal.
 */
@Service
class AuthService {

    /** BCrypt only reads the first 72 bytes; longer passwords would silently be truncated. */
    private static final int MAX_PASSWORD_BYTES = 72;

    private final UserService users;
    private final PasswordEncoder passwordEncoder;
    private final AccessTokenService accessTokens;
    private final RefreshTokenService refreshTokens;
    private final EmailTokenService emailTokens;
    private final AuthEmails emails;
    private final RateLimiter rateLimiter;
    private final AuthProperties properties;
    /** Compared against when the email is unknown, so a miss takes as long as a wrong password. */
    private final String dummyHash;

    AuthService(UserService users, PasswordEncoder passwordEncoder, AccessTokenService accessTokens,
            RefreshTokenService refreshTokens, EmailTokenService emailTokens, AuthEmails emails,
            RateLimiter rateLimiter, AuthProperties properties) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.accessTokens = accessTokens;
        this.refreshTokens = refreshTokens;
        this.emailTokens = emailTokens;
        this.emails = emails;
        this.rateLimiter = rateLimiter;
        this.properties = properties;
        this.dummyHash = passwordEncoder.encode("timing-equaliser-not-a-real-password");
    }

    /**
     * Creates an unverified account and emails a verification link. If the email already has an account, that
     * owner gets an "you already have an account" email instead, and the caller sees the same response.
     */
    @Transactional
    public void register(String email, String username, String displayName, String password, String clientIp) {
        rateLimiter.check("register", clientIp, properties.rateLimits().register());
        String passwordHash = hashNewPassword(password, "password");
        Optional<UserAccount> existing = users.findByEmail(email);
        if (existing.isPresent()) {
            emails.sendAlreadyRegistered(existing.get().email(), existing.get().displayName());
            return;
        }
        UserAccount user = users.create(new UserService.NewUser(email, username, displayName, passwordHash));
        String token = emailTokens.issue(user.id(), Purpose.VERIFY_EMAIL);
        emails.sendVerification(user.email(), user.displayName(), token);
    }

    @Transactional(readOnly = true)
    public boolean isUsernameAvailable(String username, String clientIp) {
        rateLimiter.check("username", clientIp, properties.rateLimits().usernameCheck());
        return users.isUsernameAvailable(username);
    }

    /** Confirms the address and signs the user in, so the link lands them straight in onboarding. */
    @Transactional
    public Session verifyEmail(String token) {
        UUID userId = emailTokens.consume(token, Purpose.VERIFY_EMAIL);
        UserAccount user = users.markEmailVerified(userId);
        return startSession(user);
    }

    @Transactional
    public void resendVerification(String email, String clientIp) {
        rateLimiter.check("email-request", clientIp, properties.rateLimits().emailRequest());
        users.findByEmail(email)
                .filter(user -> !user.emailVerified())
                .ifPresent(user -> emails.sendVerification(user.email(), user.displayName(),
                        emailTokens.issue(user.id(), Purpose.VERIFY_EMAIL)));
    }

    @Transactional
    public Session login(String email, String password, String clientIp) {
        rateLimiter.check("login-ip", clientIp, properties.rateLimits().login());
        rateLimiter.check("login-email", UserService.normalizeEmail(email), properties.rateLimits().login());
        Optional<LoginCredentials> credentials = users.findCredentials(email);
        String hash = credentials.map(LoginCredentials::passwordHash).orElse(dummyHash);
        boolean matches = passwordMatches(password, hash);
        if (credentials.isEmpty() || !matches) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Sign-in failed",
                    "Email or password is incorrect.", "invalid_credentials");
        }
        if (!credentials.get().emailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Email not verified",
                    "Confirm your email first. We can send you a new link.", "email_not_verified");
        }
        return startSession(users.get(credentials.get().userId()));
    }

    /**
     * Signs in to the shared demo account (seeded by the demo module), so visitors can look around without
     * signing up. It has no usable password; 404 when this deployment has no demo.
     */
    @Transactional
    public Session demo(String clientIp) {
        rateLimiter.check("login-ip", clientIp, properties.rateLimits().login());
        UserAccount account = users.findByEmail(UserAccount.DEMO_EMAIL)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No demo here",
                        "This server has no demo account.", "demo_unavailable"));
        return startSession(account);
    }

    /** Rotation and reuse detection live in {@link RefreshTokenService}; a reuse revocation must not roll back. */
    @Transactional(noRollbackFor = ApiException.class)
    public Session refresh(String refreshToken) {
        RefreshTokenService.Rotation rotation = refreshTokens.rotate(refreshToken);
        UserAccount user = users.get(rotation.userId());
        return new Session(accessTokens.issue(user.id()), rotation.successor(), user);
    }

    @Transactional
    public void logout(String refreshToken) {
        refreshTokens.revokeFamilyOf(refreshToken);
    }

    @Transactional
    public void forgotPassword(String email, String clientIp) {
        rateLimiter.check("email-request", clientIp, properties.rateLimits().emailRequest());
        users.findByEmail(email).filter(user -> !user.demo()).ifPresent(user -> emails.sendPasswordReset(user.email(), user.displayName(),
                emailTokens.issue(user.id(), Purpose.RESET_PASSWORD)));
    }

    /**
     * Sets a new password from an emailed link and signs the account out everywhere. Clicking the link also
     * proves the user owns the address, so an unverified account becomes verified.
     */
    @Transactional
    public void resetPassword(String token, String newPassword) {
        String passwordHash = hashNewPassword(newPassword, "password");
        UUID userId = emailTokens.consume(token, Purpose.RESET_PASSWORD);
        users.changePasswordHash(userId, passwordHash);
        users.markEmailVerified(userId);
        refreshTokens.revokeAllForUser(userId);
    }

    /** Signs out every other session and returns a fresh one for the device that made the change. */
    @Transactional
    public Session changePassword(UUID userId, String currentPassword, String newPassword) {
        if (users.get(userId).demo()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Demo account",
                    "The demo account is shared, so its password can't be changed.", "demo_account");
        }
        if (!passwordMatches(currentPassword, users.passwordHash(userId))) {
            throw new InvalidFieldException("currentPassword", "Current password is incorrect.");
        }
        if (currentPassword.equals(newPassword)) {
            throw new InvalidFieldException("newPassword", "Choose a password you have not used here before.");
        }
        users.changePasswordHash(userId, hashNewPassword(newPassword, "newPassword"));
        refreshTokens.revokeAllForUser(userId);
        return startSession(users.get(userId));
    }

    private Session startSession(UserAccount user) {
        AccessToken accessToken = accessTokens.issue(user.id());
        String refreshToken = refreshTokens.startFamily(user.id());
        return new Session(accessToken, Optional.of(refreshToken), user);
    }

    private String hashNewPassword(String password, String field) {
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
            throw new InvalidFieldException(field, "Use a shorter password (at most 72 bytes).");
        }
        return passwordEncoder.encode(password);
    }

    private boolean passwordMatches(String raw, String hash) {
        // BCrypt rejects inputs over 72 bytes; such a password can never have been set, so it cannot match.
        return raw.getBytes(StandardCharsets.UTF_8).length <= MAX_PASSWORD_BYTES && passwordEncoder.matches(raw, hash);
    }

    /**
     * A signed-in session: the access token for the response body, the refresh token for the cookie (empty when a
     * concurrent refresh already set it), and the account.
     */
    record Session(AccessToken accessToken, Optional<String> refreshToken, UserAccount user) {
    }
}
