package com.collabze.auth;

import com.collabze.common.AppProperties;
import com.collabze.common.error.ApiException;
import com.collabze.common.web.CurrentUserId;
import com.collabze.user.UserAccount;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authentication endpoints.
 * <p>
 * <b>Tokens:</b> the access token (15 min JWT) is returned in the body and kept in memory by the SPA. The refresh
 * token travels only in an {@code HttpOnly} cookie, so JavaScript (and therefore an XSS payload) can never read it.
 * <p>
 * <b>Cookie scope:</b> {@code Path=/api/v1/auth} means the browser sends it only to these endpoints, never with
 * ordinary API calls. {@code SameSite=Strict} stops other sites from triggering requests that carry it. In
 * production Vercel forwards {@code /api/*} to the backend, so the cookie is first-party on the frontend's own
 * domain and no custom domain is needed (decision D5).
 * <p>
 * <b>CSRF:</b> refresh and logout act on the cookie alone, so they also require the request's {@code Origin} to be
 * the frontend. Other endpoints take a JSON body, which a cross-site form cannot send without a CORS preflight
 * that we never approve.
 */
@RestController
@RequestMapping("/api/v1/auth")
class AuthController {

    static final String REFRESH_COOKIE = "collabze_rt";
    private static final String COOKIE_PATH = "/api/v1/auth";

    private final AuthService auth;
    private final AuthProperties properties;
    private final AppProperties app;

    AuthController(AuthService auth, AuthProperties properties, AppProperties app) {
        this.auth = auth;
        this.properties = properties;
        this.app = app;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void register(@Valid @RequestBody RegisterRequest request, HttpServletRequest http) {
        auth.register(request.email(), request.username(), request.displayName(), request.password(),
                http.getRemoteAddr());
    }

    @GetMapping("/username-available")
    UsernameAvailability usernameAvailable(
            @RequestParam @Pattern(regexp = USERNAME_PATTERN, message = USERNAME_MESSAGE) String username,
            HttpServletRequest http) {
        return new UsernameAvailability(auth.isUsernameAvailable(username, http.getRemoteAddr()));
    }

    @PostMapping("/verify-email")
    SessionResponse verifyEmail(@Valid @RequestBody TokenRequest request, HttpServletResponse response) {
        return respond(auth.verifyEmail(request.token()), response);
    }

    @PostMapping("/verify-email/resend")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void resendVerification(@Valid @RequestBody EmailRequest request, HttpServletRequest http) {
        auth.resendVerification(request.email(), http.getRemoteAddr());
    }

    @PostMapping("/login")
    SessionResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http,
            HttpServletResponse response) {
        return respond(auth.login(request.email(), request.password(), http.getRemoteAddr()), response);
    }

    /** "Try the demo": a session for the shared demo account, when this deployment seeded one. */
    @PostMapping("/demo")
    SessionResponse demo(HttpServletRequest http, HttpServletResponse response) {
        return respond(auth.demo(http.getRemoteAddr()), response);
    }

    @PostMapping("/refresh")
    SessionResponse refresh(@CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken,
            HttpServletRequest http, HttpServletResponse response) {
        requireFrontendOrigin(http);
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Unauthorized", "Sign in to continue.", "refresh_missing");
        }
        try {
            return respond(auth.refresh(refreshToken), response);
        } catch (ApiException ex) {
            // Unknown, expired or reused: drop the useless cookie so the browser stops sending it.
            clearRefreshCookie(response);
            throw ex;
        }
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(@CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken,
            HttpServletRequest http, HttpServletResponse response) {
        requireFrontendOrigin(http);
        if (refreshToken != null && !refreshToken.isBlank()) {
            auth.logout(refreshToken);
        }
        clearRefreshCookie(response);
    }

    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void forgotPassword(@Valid @RequestBody EmailRequest request, HttpServletRequest http) {
        auth.forgotPassword(request.email(), http.getRemoteAddr());
    }

    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        auth.resetPassword(request.token(), request.password());
    }

    /** Requires a valid access token (see SecurityConfig): the only authenticated endpoint under /auth. */
    @PostMapping("/change-password")
    SessionResponse changePassword(@CurrentUserId UUID userId, @Valid @RequestBody ChangePasswordRequest request,
            HttpServletResponse response) {
        return respond(auth.changePassword(userId, request.currentPassword(), request.newPassword()), response);
    }

    private SessionResponse respond(AuthService.Session session, HttpServletResponse response) {
        session.refreshToken().ifPresent(token -> setRefreshCookie(response, token));
        return new SessionResponse(session.accessToken().value(), session.accessToken().expiresAt(), session.user());
    }

    private void setRefreshCookie(HttpServletResponse response, String token) {
        response.addHeader(HttpHeaders.SET_COOKIE, refreshCookie(token, properties.refreshTokenTtl()).toString());
    }

    private void clearRefreshCookie(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, refreshCookie("", Duration.ZERO).toString());
    }

    private ResponseCookie refreshCookie(String value, Duration maxAge) {
        return ResponseCookie.from(REFRESH_COOKIE, value)
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite("Strict")
                .path(COOKIE_PATH)
                .maxAge(maxAge)
                .build();
    }

    private void requireFrontendOrigin(HttpServletRequest http) {
        String origin = http.getHeader(HttpHeaders.ORIGIN);
        if (origin == null || !origin.equals(app.frontendBase())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Forbidden", "This request must come from the Collabze app.",
                    "origin_not_allowed");
        }
    }

    // ---- Request and response bodies ----

    static final String USERNAME_PATTERN = "^[A-Za-z0-9](?:[A-Za-z0-9_-]{1,28})[A-Za-z0-9]$";
    static final String USERNAME_MESSAGE =
            "3–30 characters: letters, numbers, - and _, starting and ending with a letter or number.";

    record RegisterRequest(
            @NotBlank(message = "Enter your email.") @Email(message = "Enter a valid email address.")
            @Size(max = 254, message = "Email is too long.") String email,
            @NotBlank(message = "Choose a username.")
            @Pattern(regexp = USERNAME_PATTERN, message = USERNAME_MESSAGE) String username,
            @NotBlank(message = "Enter your name.") @Size(max = 60, message = "Use at most 60 characters.")
            String displayName,
            @NotBlank(message = "Choose a password.")
            @Size(min = 8, max = 72, message = "Use 8 to 72 characters.") String password) {
    }

    record LoginRequest(
            @NotBlank(message = "Enter your email.") @Size(max = 254) String email,
            @NotBlank(message = "Enter your password.") @Size(max = 200) String password) {
    }

    record EmailRequest(
            @NotBlank(message = "Enter your email.") @Email(message = "Enter a valid email address.")
            @Size(max = 254) String email) {
    }

    record TokenRequest(@NotBlank @Size(max = 100) String token) {
    }

    record ResetPasswordRequest(
            @NotBlank @Size(max = 100) String token,
            @NotBlank(message = "Choose a password.")
            @Size(min = 8, max = 72, message = "Use 8 to 72 characters.") String password) {
    }

    record ChangePasswordRequest(
            @NotBlank(message = "Enter your current password.") @Size(max = 200) String currentPassword,
            @NotBlank(message = "Choose a new password.")
            @Size(min = 8, max = 72, message = "Use 8 to 72 characters.") String newPassword) {
    }

    record UsernameAvailability(boolean available) {
    }

    /** Returned by every endpoint that signs the user in. {@code expiresAt} lets the client refresh ahead of time. */
    record SessionResponse(String accessToken, Instant expiresAt, UserAccount user) {
    }
}
