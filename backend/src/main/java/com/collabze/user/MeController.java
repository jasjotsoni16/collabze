package com.collabze.user;

import com.collabze.common.validation.TimeZoneId;
import com.collabze.common.web.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in user's own account. */
@RestController
@RequestMapping("/api/v1/me")
class MeController {

    private final UserService userService;

    MeController(UserService userService) {
        this.userService = userService;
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

    record OnboardingRequest(
            @NotBlank(message = "Choose your time zone.") @TimeZoneId String timezone,
            @NotNull(message = "Choose how many hours you can give each week.")
            @Min(value = 1, message = "At least 1 hour per week.")
            @Max(value = 40, message = "At most 40 hours per week.")
            Integer hoursPerWeek) {
    }
}
