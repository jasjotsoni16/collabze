package com.collabze.user;

import com.collabze.common.error.ConflictException;
import com.collabze.common.error.InvalidFieldException;
import com.collabze.common.error.NotFoundException;
import com.collabze.common.storage.FileStorage;
import com.collabze.skill.SkillService;
import com.collabze.skill.SkillView;
import com.collabze.user.Profile.ProfileSkill;
import java.time.Clock;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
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

    /** Most skills a profile can list; enough to describe anyone, few enough to stay meaningful. */
    public static final int MAX_SKILLS = 20;

    private static final Comparator<ProfileSkill> STRONGEST_FIRST = Comparator
            .comparing(ProfileSkill::level).reversed()
            .thenComparing(ProfileSkill::name, String.CASE_INSENSITIVE_ORDER);

    private final UserRepository users;
    private final SkillService skills;
    private final FileStorage storage;
    private final Clock clock;

    UserService(UserRepository users, SkillService skills, FileStorage storage, Clock clock) {
        this.users = users;
        this.skills = skills;
        this.storage = storage;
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
            return account(users.saveAndFlush(user));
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
        return account(find(userId));
    }

    @Transactional(readOnly = true)
    public Optional<UserAccount> findByEmail(String email) {
        return users.findByEmail(normalizeEmail(email)).map(this::account);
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
        return account(user);
    }

    @Transactional
    public UserAccount completeOnboarding(UUID userId, String timezone, int hoursPerWeek) {
        User user = find(userId);
        user.completeOnboarding(timezone, hoursPerWeek, clock.instant());
        return account(user);
    }

    /**
     * The public profile for {@code username} (any letter case). Accounts that never verified their email have
     * no profile: they cannot sign in, and their username may be squatted.
     */
    @Transactional(readOnly = true)
    public Profile profile(String username) {
        return users.findByUsernameIgnoreCase(username.trim())
                .filter(User::isEmailVerified)
                .map(this::profile)
                .orElseThrow(() -> new NotFoundException("No member with this username."));
    }

    @Transactional(readOnly = true)
    public Profile profile(UUID userId) {
        return profile(find(userId));
    }

    /** Blank texts are stored as null. Values are already validated by the caller. */
    @Transactional
    public Profile updateProfile(UUID userId, ProfileUpdate update) {
        User user = find(userId);
        user.updateProfile(update.displayName().trim(), blankToNull(update.bio()), blankToNull(update.githubUrl()),
                blankToNull(update.portfolioUrl()));
        return profile(user);
    }

    /**
     * Replaces the whole skill list.
     *
     * @throws InvalidFieldException on field {@code skills} for too many, repeated or unknown skills
     */
    @Transactional
    public Profile replaceSkills(UUID userId, List<SkillChoice> choices) {
        if (choices.size() > MAX_SKILLS) {
            throw new InvalidFieldException("skills", "Choose at most " + MAX_SKILLS + " skills.");
        }
        Set<UUID> ids = new HashSet<>();
        for (SkillChoice choice : choices) {
            if (!ids.add(choice.skillId())) {
                throw new InvalidFieldException("skills", "Each skill can only be listed once.");
            }
        }
        if (skills.findAll(ids).size() != ids.size()) {
            throw new InvalidFieldException("skills", "One of these skills does not exist. Reload and try again.");
        }
        User user = find(userId);
        user.replaceSkills(choices.stream().map(c -> new UserSkill(c.skillId(), c.level())).toList());
        return profile(user);
    }

    /**
     * Points the account at a newly stored avatar file (or at none, with {@code null}).
     *
     * @return the previous key, which the caller deletes once this transaction has committed
     */
    @Transactional
    public String replaceAvatarKey(UUID userId, String newKey) {
        return find(userId).replaceAvatarKey(newKey);
    }

    /** Public name cards for the given ids, for lists that show people (idea owners, team members). */
    @Transactional(readOnly = true)
    public Map<UUID, Member> members(Collection<UUID> userIds) {
        Map<UUID, Member> result = new HashMap<>();
        users.findAllById(new HashSet<>(userIds))
                .forEach(user -> result.put(user.getId(), new Member(user.getId(), user.getUsername(),
                        user.getDisplayName(), avatarUrl(user))));
        return result;
    }

    private UserAccount account(User user) {
        return user.toAccount(avatarUrl(user));
    }

    private Profile profile(User user) {
        Map<UUID, SkillView> known = skills.findAll(user.getSkills().stream().map(UserSkill::skillId).toList());
        List<ProfileSkill> profileSkills = user.getSkills().stream()
                .filter(s -> known.containsKey(s.skillId()))
                .map(s -> {
                    SkillView skill = known.get(s.skillId());
                    return new ProfileSkill(skill.id(), skill.name(), skill.slug(), skill.category(), s.level());
                })
                .sorted(STRONGEST_FIRST)
                .toList();
        return new Profile(user.getId(), user.getUsername(), user.getDisplayName(), user.getBio(), avatarUrl(user),
                user.getGithubUrl(), user.getPortfolioUrl(), user.getTimezone(), user.getHoursPerWeek(),
                profileSkills, user.getCreatedAt());
    }

    private String avatarUrl(User user) {
        return user.getAvatarKey() == null ? null : storage.publicUrl(user.getAvatarKey());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private User find(UUID userId) {
        return users.findById(userId).orElseThrow(() -> new NotFoundException("User not found."));
    }

    private static ConflictException usernameTaken() {
        return new ConflictException("This username is already taken.", "username");
    }

    /** A member as shown next to their content: enough to render a name, an avatar and a profile link. */
    public record Member(UUID id, String username, String displayName, String avatarUrl) {
    }

    /** Input for {@link #updateProfile}. */
    public record ProfileUpdate(String displayName, String bio, String githubUrl, String portfolioUrl) {
    }

    /** One entry of {@link #replaceSkills}. */
    public record SkillChoice(UUID skillId, SkillLevel level) {
    }

    /** Input for {@link #create}. The password is already hashed by the caller. */
    public record NewUser(String email, String username, String displayName, String passwordHash) {
    }

    /** The minimum login needs; deliberately separate from {@link UserAccount} so the hash never leaks into responses. */
    public record LoginCredentials(UUID userId, String passwordHash, boolean emailVerified) {
    }
}
