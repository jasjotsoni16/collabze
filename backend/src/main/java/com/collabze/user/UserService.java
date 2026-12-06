package com.collabze.user;

import com.collabze.common.error.ConflictException;
import com.collabze.common.error.NotFoundException;
import java.time.Clock;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Public API of the user module: creating accounts and reading or changing account state.
 * The auth module decides <em>when</em> these happen (registration, verification, password reset).
 */
@Service
public class UserService {

    /** Names that would clash with routes or impersonate the site. Compared case-insensitively. */
    private static final Set<String> RESERVED_USERNAMES = Set.of(
            "admin", "administrator", "api", "app", "auth", "collabze", "design", "explore", "help",
            "login", "logout", "me", "moderator", "new", "onboarding", "root", "settings", "showcase",
            "signup", "staff", "support", "system", "team", "teams");

    private final UserRepository users;
    private final Clock clock;

    UserService(UserRepository users, Clock clock) {
        this.users = users;
        this.clock = clock;
    }

    /** Trimmed and lowercased; the form in which emails are stored and looked up. */
    public static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    @Transactional(readOnly = true)
    public boolean emailExists(String email) {
        return users.existsByEmail(normalizeEmail(email));
    }

    @Transactional(readOnly = true)
    public boolean isUsernameAvailable(String username) {
        String trimmed = username.trim();
        return !RESERVED_USERNAMES.contains(trimmed.toLowerCase(Locale.ROOT))
                && !users.existsByUsernameIgnoreCase(trimmed);
    }

    /**
     * Creates an unverified account. The caller has already checked that the email is free.
     *
     * @throws ConflictException on field {@code username} if the username is reserved or taken
     */
    @Transactional
    public UserAccount create(NewUser newUser) {
        String username = newUser.username().trim();
        if (!isUsernameAvailable(username)) {
            throw usernameTaken();
        }
        User user = new User(normalizeEmail(newUser.email()), username, newUser.displayName().trim(),
                newUser.passwordHash());
        try {
            return users.saveAndFlush(user).toAccount();
        } catch (DataIntegrityViolationException raceLost) {
            // Another request registered the same username or email between our check and the insert.
            String cause = String.valueOf(raceLost.getMostSpecificCause().getMessage());
            if (cause.contains("users_email_key")) {
                throw new ConflictException("An account with this email already exists.", "email");
            }
            throw usernameTaken();
        }
    }

    @Transactional(readOnly = true)
    public UserAccount get(UUID userId) {
        return find(userId).toAccount();
    }

    @Transactional(readOnly = true)
    public Optional<UserAccount> findByEmail(String email) {
        return users.findByEmail(normalizeEmail(email)).map(User::toAccount);
    }

    /** What login needs to check a password. Empty if no account uses this email. */
    @Transactional(readOnly = true)
    public Optional<LoginCredentials> findCredentials(String email) {
        return users.findByEmail(normalizeEmail(email))
                .map(user -> new LoginCredentials(user.getId(), user.getPasswordHash(), user.isEmailVerified()));
    }

    @Transactional(readOnly = true)
    public String passwordHash(UUID userId) {
        return find(userId).getPasswordHash();
    }

    @Transactional
    public void changePasswordHash(UUID userId, String passwordHash) {
        find(userId).changePasswordHash(passwordHash);
    }

    @Transactional
    public UserAccount markEmailVerified(UUID userId) {
        User user = find(userId);
        user.markEmailVerified(clock.instant());
        return user.toAccount();
    }

    @Transactional
    public UserAccount completeOnboarding(UUID userId, String timezone, int hoursPerWeek) {
        User user = find(userId);
        user.completeOnboarding(timezone, hoursPerWeek, clock.instant());
        return user.toAccount();
    }

    private User find(UUID userId) {
        return users.findById(userId).orElseThrow(() -> new NotFoundException("User not found."));
    }

    private static ConflictException usernameTaken() {
        return new ConflictException("This username is already taken.", "username");
    }

    /** Input for {@link #create}. The password is already hashed by the caller. */
    public record NewUser(String email, String username, String displayName, String passwordHash) {
    }

    /** The minimum login needs; deliberately separate from {@link UserAccount} so the hash never leaks into responses. */
    public record LoginCredentials(UUID userId, String passwordHash, boolean emailVerified) {
    }
}
