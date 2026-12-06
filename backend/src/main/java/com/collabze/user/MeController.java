package com.collabze.user;

import com.collabze.common.validation.HttpUrl;
import com.collabze.common.validation.TimeZoneId;
import com.collabze.common.web.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** The signed-in user's own account and profile. */
@RestController
@RequestMapping("/api/v1/me")
class MeController {

    /** A GitHub profile URL. GitHub usernames: 1–39 letters, digits or single hyphens, no hyphen at either end. */
    static final String GITHUB_URL_PATTERN = "^$|^https://github\\.com/[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$";

    private final UserService userService;
    private final AvatarService avatarService;

    MeController(UserService userService, AvatarService avatarService) {
        this.userService = userService;
        this.avatarService = avatarService;
    }

    @GetMapping
    UserAccount me(@CurrentUserId UUID userId) {
        return userService.get(userId);
    }

    /** Last step after sign-up: how much time the user has and where they are. Can be repeated to update. */
    @PutMapping("/onboarding")
    UserAccount completeOnboarding(@CurrentUserId UUID userId, @Valid @RequestBody OnboardingRequest request) {
        return userService.completeOnboarding(userId, request.timezone(), request.hoursPerWeek());
    }

    @GetMapping("/profile")
    Profile profile(@CurrentUserId UUID userId) {
        return userService.profile(userId);
    }

    @PutMapping("/profile")
    Profile updateProfile(@CurrentUserId UUID userId, @Valid @RequestBody ProfileRequest request) {
        return userService.updateProfile(userId, new UserService.ProfileUpdate(
                request.displayName(), request.bio(), request.githubUrl(), request.portfolioUrl()));
    }

    /** Replaces the whole list; send an empty list to clear it. */
    @PutMapping("/skills")
    Profile replaceSkills(@CurrentUserId UUID userId, @Valid @RequestBody SkillsRequest request) {
        return userService.replaceSkills(userId, request.skills().stream()
                .map(choice -> new UserService.SkillChoice(choice.skillId(), choice.level()))
                .toList());
    }

    /** Multipart field {@code file}: a JPEG, PNG or GIF. Stored as a 256 px square JPEG. */
    @PostMapping(path = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    UserAccount uploadAvatar(@CurrentUserId UUID userId, @RequestParam("file") MultipartFile file) {
        return avatarService.upload(userId, file);
    }

    @DeleteMapping("/avatar")
    UserAccount removeAvatar(@CurrentUserId UUID userId) {
        return avatarService.remove(userId);
    }

    record OnboardingRequest(
            @NotBlank(message = "Choose your time zone.") @TimeZoneId String timezone,
            @NotNull(message = "Choose how many hours you can give each week.")
            @Min(value = 1, message = "At least 1 hour per week.")
            @Max(value = 40, message = "At most 40 hours per week.")
            Integer hoursPerWeek) {
    }

    /** Optional fields may be null or empty; both clear the value. */
    record ProfileRequest(
            @NotBlank(message = "Enter your name.") @Size(max = 60, message = "Use at most 60 characters.")
            String displayName,
            @Size(max = 500, message = "Keep your bio under 500 characters.") String bio,
            @Pattern(regexp = GITHUB_URL_PATTERN,
                    message = "Use your GitHub profile link, like https://github.com/your-name.")
            String githubUrl,
            @Size(max = 200, message = "This link is too long.") @HttpUrl String portfolioUrl) {
    }

    record SkillsRequest(@NotNull(message = "Send a list of skills.") List<@Valid @NotNull SkillChoiceRequest> skills) {
    }

    record SkillChoiceRequest(
            @NotNull(message = "Choose a skill.") UUID skillId,
            @NotNull(message = "Choose a level.") SkillLevel level) {
    }
}
