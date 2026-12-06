package com.collabze.auth;

import static com.collabze.auth.AuthTestClient.ORIGIN;
import static com.collabze.auth.AuthTestClient.PASSWORD;
import static com.collabze.auth.AuthTestClient.newAccount;
import static com.collabze.auth.AuthTestClient.refreshCookieValue;
import static com.collabze.auth.AuthTestClient.session;
import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.auth.AuthTestClient.Account;
import com.collabze.auth.AuthTestClient.Session;
import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class AuthFlowTests {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    JdbcClient jdbc;

    AuthTestClient client;

    @BeforeEach
    void setUp() {
        client = new AuthTestClient(mvc, mailer);
    }

    @Nested
    class Registration {

        @Test
        void registerSendsAVerificationLinkAndBlocksLoginUntilVerified() {
            Account account = newAccount();

            assertThat(client.register(account)).hasStatus(HttpStatus.ACCEPTED);
            assertThat(mailer.lastTo(account.email())).get()
                    .satisfies(email -> assertThat(email.subject()).contains("Confirm your email"));

            assertThat(client.login(account.email(), PASSWORD))
                    .hasStatus(HttpStatus.FORBIDDEN)
                    .bodyJson().extractingPath("$.code").isEqualTo("email_not_verified");
        }

        @Test
        void verifyingTheEmailSignsTheUserInWithASecureRefreshCookie() {
            Account account = newAccount();
            client.register(account);

            MvcTestResult verified = client.post("/api/v1/auth/verify-email",
                    "{\"token\":\"%s\"}".formatted(mailer.lastTokenFor(account.email())));

            assertThat(verified).hasStatusOk().bodyJson().extractingPath("$.user.emailVerified").isEqualTo(true);
            String setCookie = verified.getResponse().getHeader(HttpHeaders.SET_COOKIE);
            assertThat(setCookie)
                    .startsWith(AuthController.REFRESH_COOKIE + "=")
                    .contains("Path=/api/v1/auth", "HttpOnly", "SameSite=Strict", "Max-Age=2592000");

            Session session = session(verified);
            assertThat(client.me(session.accessToken())).hasStatusOk()
                    .bodyJson().extractingPath("$.username").isEqualTo(account.username());
        }

        @Test
        void aVerificationLinkWorksOnlyOnce() {
            Account account = newAccount();
            client.register(account);
            String token = mailer.lastTokenFor(account.email());

            assertThat(client.post("/api/v1/auth/verify-email", "{\"token\":\"%s\"}".formatted(token))).hasStatusOk();
            assertThat(client.post("/api/v1/auth/verify-email", "{\"token\":\"%s\"}".formatted(token)))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.code").isEqualTo("token_invalid");
        }

        @Test
        void anExpiredVerificationLinkIsRejected() {
            Account account = newAccount();
            client.register(account);
            String token = mailer.lastTokenFor(account.email());
            jdbc.sql("update email_tokens set expires_at = now() - interval '1 minute' where token_hash = ?")
                    .param(SecureTokens.hash(token)).update();

            assertThat(client.post("/api/v1/auth/verify-email", "{\"token\":\"%s\"}".formatted(token)))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.code").isEqualTo("token_invalid");
        }

        @Test
        void registeringAnExistingEmailLooksTheSameButEmailsTheOwnerInstead() {
            Account account = newAccount();
            client.registerAndVerify(account);
            Account sameEmail = new Account(account.email().toUpperCase(), newAccount().username(), "Someone Else");

            assertThat(client.register(sameEmail)).hasStatus(HttpStatus.ACCEPTED);

            assertThat(mailer.lastTo(account.email())).get()
                    .satisfies(email -> assertThat(email.subject()).isEqualTo("You already have a Collabze account"));
            assertThat(jdbc.sql("select count(*) from users where email = ?").param(account.email())
                    .query(Integer.class).single()).isEqualTo(1);
        }

        @Test
        void usernamesAreUniqueIgnoringCase() {
            Account first = newAccount();
            client.register(first);
            Account clash = new Account(newAccount().email(), first.username().toUpperCase(), "Clash");

            assertThat(client.register(clash))
                    .hasStatus(HttpStatus.CONFLICT)
                    .bodyJson().extractingPath("$.errors[0].field").isEqualTo("username");
        }

        @Test
        void invalidRegistrationsReturnFieldErrors() {
            MvcTestResult result = client.post("/api/v1/auth/register", """
                    {"email":"not-an-email","username":"a","displayName":"","password":"short"}
                    """);

            assertThat(result).hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[*].field")
                    .asArray().containsExactlyInAnyOrder("email", "username", "displayName", "password");
        }

        @Test
        void usernameAvailabilityChecksTakenReservedAndFreeNames() {
            Account taken = newAccount();
            client.register(taken);

            assertThat(mvc.get().uri("/api/v1/auth/username-available?username=" + taken.username().toUpperCase()))
                    .hasStatusOk().bodyJson().extractingPath("$.available").isEqualTo(false);
            assertThat(mvc.get().uri("/api/v1/auth/username-available?username=Admin"))
                    .hasStatusOk().bodyJson().extractingPath("$.available").isEqualTo(false);
            assertThat(mvc.get().uri("/api/v1/auth/username-available?username=" + newAccount().username()))
                    .hasStatusOk().bodyJson().extractingPath("$.available").isEqualTo(true);
            assertThat(mvc.get().uri("/api/v1/auth/username-available?username=no spaces"))
                    .hasStatus(HttpStatus.BAD_REQUEST);
        }

        @Test
        void resendingVerificationReplacesTheOldLink() {
            Account account = newAccount();
            client.register(account);
            String first = mailer.lastTokenFor(account.email());

            assertThat(client.post("/api/v1/auth/verify-email/resend", "{\"email\":\"%s\"}".formatted(account.email())))
                    .hasStatus(HttpStatus.ACCEPTED);
            String second = mailer.lastTokenFor(account.email());

            assertThat(second).isNotEqualTo(first);
            assertThat(client.post("/api/v1/auth/verify-email", "{\"token\":\"%s\"}".formatted(first)))
                    .hasStatus(HttpStatus.BAD_REQUEST);
            assertThat(client.post("/api/v1/auth/verify-email", "{\"token\":\"%s\"}".formatted(second)))
                    .hasStatusOk();
        }
    }

    @Nested
    class Login {

        @Test
        void wrongPasswordAndUnknownEmailGiveTheSameAnswer() {
            Account account = newAccount();
            client.registerAndVerify(account);

            assertThat(client.login(account.email(), "wrong password"))
                    .hasStatus(HttpStatus.UNAUTHORIZED)
                    .bodyJson().extractingPath("$.code").isEqualTo("invalid_credentials");
            assertThat(client.login("nobody-" + account.email(), PASSWORD))
                    .hasStatus(HttpStatus.UNAUTHORIZED)
                    .bodyJson().extractingPath("$.code").isEqualTo("invalid_credentials");
        }

        @Test
        void loginIgnoresEmailCase() {
            Account account = newAccount();
            client.registerAndVerify(account);

            assertThat(client.login(account.email().toUpperCase(), PASSWORD)).hasStatusOk();
        }

        @Test
        void aTokenSignedWithAnotherKeyIsRejected() {
            String forged = "eyJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJjb2xsYWJ6ZSIsInN1YiI6IjAxOTAwMDAwLTAwMDAtNzAwMC04MDAwLTAw"
                    + "MDAwMDAwMDAwMCIsImV4cCI6NDEwMjQ0NDgwMH0.c2lnbmVkLXdpdGgtYW5vdGhlci1rZXktbm90LW91cnMtYXQtYWxs";
            assertThat(client.me(forged)).hasStatus(HttpStatus.UNAUTHORIZED)
                    .hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON);
        }
    }

    @Nested
    class Refresh {

        @Test
        void everyRefreshRotatesTheToken() {
            Session login = client.registerAndVerify(newAccount());

            MvcTestResult first = client.refresh(login.refreshToken());
            assertThat(first).hasStatusOk();
            String second = refreshCookieValue(first);
            assertThat(second).isNotNull().isNotEqualTo(login.refreshToken());

            MvcTestResult next = client.refresh(second);
            assertThat(next).hasStatusOk();
            assertThat(refreshCookieValue(next)).isNotNull().isNotEqualTo(second);
        }

        @Test
        void reusingARotatedTokenRevokesTheWholeFamily() {
            Session login = client.registerAndVerify(newAccount());
            String stolen = login.refreshToken();
            String current = refreshCookieValue(client.refresh(stolen));
            // Move the rotation outside the grace window, as if the thief came back later.
            jdbc.sql("update refresh_tokens set revoked_at = now() - interval '1 minute' where token_hash = ?")
                    .param(SecureTokens.hash(stolen)).update();

            assertThat(client.refresh(stolen))
                    .hasStatus(HttpStatus.UNAUTHORIZED)
                    .bodyJson().extractingPath("$.code").isEqualTo("refresh_reused");
            // The legitimate user's newer token died with the family.
            assertThat(client.refresh(current)).hasStatus(HttpStatus.UNAUTHORIZED);
        }

        @Test
        void aSecondRefreshInsideTheGraceWindowGetsAnAccessTokenButNoNewCookie() {
            Session login = client.registerAndVerify(newAccount());
            assertThat(client.refresh(login.refreshToken())).hasStatusOk();

            MvcTestResult otherTab = client.refresh(login.refreshToken());

            assertThat(otherTab).hasStatusOk().bodyJson().extractingPath("$.accessToken").isNotNull();
            assertThat(otherTab.getResponse().getHeader(HttpHeaders.SET_COOKIE)).isNull();
        }

        @Test
        void anExpiredRefreshTokenIsRejectedAndTheCookieCleared() {
            Session login = client.registerAndVerify(newAccount());
            jdbc.sql("update refresh_tokens set expires_at = now() - interval '1 second' where token_hash = ?")
                    .param(SecureTokens.hash(login.refreshToken())).update();

            MvcTestResult result = client.refresh(login.refreshToken());

            assertThat(result).hasStatus(HttpStatus.UNAUTHORIZED);
            assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).contains("Max-Age=0");
        }

        @Test
        void refreshRequiresTheFrontendOrigin() {
            Session login = client.registerAndVerify(newAccount());
            Cookie cookie = new Cookie(AuthController.REFRESH_COOKIE, login.refreshToken());

            assertThat(mvc.post().uri("/api/v1/auth/refresh").cookie(cookie))
                    .hasStatus(HttpStatus.FORBIDDEN);
            assertThat(mvc.post().uri("/api/v1/auth/refresh").header(HttpHeaders.ORIGIN, "https://evil.example")
                    .cookie(cookie))
                    .hasStatus(HttpStatus.FORBIDDEN)
                    .bodyJson().extractingPath("$.code").isEqualTo("origin_not_allowed");
        }

        @Test
        void anExpiredAccessTokenInTheHeaderDoesNotBlockRefresh() {
            Session login = client.registerAndVerify(newAccount());

            assertThat(mvc.post().uri("/api/v1/auth/refresh")
                    .header(HttpHeaders.ORIGIN, ORIGIN)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer not-a-valid-jwt")
                    .cookie(new Cookie(AuthController.REFRESH_COOKIE, login.refreshToken())))
                    .hasStatusOk();
        }

        @Test
        void refreshWithoutACookieIs401() {
            assertThat(mvc.post().uri("/api/v1/auth/refresh").header(HttpHeaders.ORIGIN, ORIGIN))
                    .hasStatus(HttpStatus.UNAUTHORIZED)
                    .bodyJson().extractingPath("$.code").isEqualTo("refresh_missing");
        }
    }

    @Nested
    class Logout {

        @Test
        void logoutEndsTheSessionAndClearsTheCookie() {
            Session login = client.registerAndVerify(newAccount());

            MvcTestResult result = client.logout(login.refreshToken());

            assertThat(result).hasStatus(HttpStatus.NO_CONTENT);
            assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).contains("Max-Age=0");
            assertThat(client.refresh(login.refreshToken())).hasStatus(HttpStatus.UNAUTHORIZED);
        }

        @Test
        void logoutOnlyEndsThatDevice() {
            Account account = newAccount();
            Session laptop = client.registerAndVerify(account);
            Session phone = session(client.login(account.email(), PASSWORD));

            client.logout(laptop.refreshToken());

            assertThat(client.refresh(phone.refreshToken())).hasStatusOk();
        }
    }

    @Nested
    class Passwords {

        @Test
        void resetPasswordChangesThePasswordAndSignsOutEverywhere() {
            Account account = newAccount();
            Session session = client.registerAndVerify(account);

            assertThat(client.post("/api/v1/auth/forgot-password", "{\"email\":\"%s\"}".formatted(account.email())))
                    .hasStatus(HttpStatus.ACCEPTED);
            String token = mailer.lastTokenFor(account.email());

            assertThat(client.post("/api/v1/auth/reset-password",
                    "{\"token\":\"%s\",\"password\":\"a brand new password\"}".formatted(token)))
                    .hasStatus(HttpStatus.NO_CONTENT);

            assertThat(client.refresh(session.refreshToken())).hasStatus(HttpStatus.UNAUTHORIZED);
            assertThat(client.login(account.email(), PASSWORD)).hasStatus(HttpStatus.UNAUTHORIZED);
            assertThat(client.login(account.email(), "a brand new password")).hasStatusOk();
        }

        @Test
        void resettingAlsoVerifiesAnUnverifiedEmail() {
            Account account = newAccount();
            client.register(account);
            client.post("/api/v1/auth/forgot-password", "{\"email\":\"%s\"}".formatted(account.email()));

            client.post("/api/v1/auth/reset-password",
                    "{\"token\":\"%s\",\"password\":\"another new password\"}"
                            .formatted(mailer.lastTokenFor(account.email())));

            assertThat(client.login(account.email(), "another new password")).hasStatusOk();
        }

        @Test
        void forgotPasswordForAnUnknownEmailLooksTheSameAndSendsNothing() {
            String unknown = newAccount().email();

            assertThat(client.post("/api/v1/auth/forgot-password", "{\"email\":\"%s\"}".formatted(unknown)))
                    .hasStatus(HttpStatus.ACCEPTED);
            assertThat(mailer.sentTo(unknown)).isEmpty();
        }

        @Test
        void aVerificationTokenCannotResetAPassword() {
            Account account = newAccount();
            client.register(account);

            assertThat(client.post("/api/v1/auth/reset-password",
                    "{\"token\":\"%s\",\"password\":\"sneaky new password\"}"
                            .formatted(mailer.lastTokenFor(account.email()))))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.code").isEqualTo("token_invalid");
        }

        @Test
        void changePasswordChecksTheCurrentOneAndKeepsOnlyThisDeviceSignedIn() {
            Account account = newAccount();
            Session laptop = client.registerAndVerify(account);
            Session phone = session(client.login(account.email(), PASSWORD));

            assertThat(client.authorizedPost("/api/v1/auth/change-password", laptop.accessToken(),
                    "{\"currentPassword\":\"wrong\",\"newPassword\":\"next password 1\"}"))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[0].field").isEqualTo("currentPassword");

            MvcTestResult changed = client.authorizedPost("/api/v1/auth/change-password", laptop.accessToken(),
                    "{\"currentPassword\":\"%s\",\"newPassword\":\"next password 1\"}".formatted(PASSWORD));

            assertThat(changed).hasStatusOk();
            assertThat(client.refresh(session(changed).refreshToken())).hasStatusOk();
            assertThat(client.refresh(phone.refreshToken())).hasStatus(HttpStatus.UNAUTHORIZED);
            assertThat(client.login(account.email(), "next password 1")).hasStatusOk();
        }

        @Test
        void changePasswordRequiresAnAccessToken() {
            assertThat(client.post("/api/v1/auth/change-password",
                    "{\"currentPassword\":\"a\",\"newPassword\":\"next password 1\"}"))
                    .hasStatus(HttpStatus.UNAUTHORIZED);
        }
    }

    @Nested
    class Onboarding {

        @Test
        void onboardingStoresAvailabilityAndTimezone() {
            Session session = client.registerAndVerify(newAccount());

            assertThat(client.me(session.accessToken())).hasStatusOk()
                    .bodyJson().extractingPath("$.onboarded").isEqualTo(false);

            assertThat(mvc.put().uri("/api/v1/me/onboarding")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + session.accessToken())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"timezone\":\"Asia/Kolkata\",\"hoursPerWeek\":6}"))
                    .hasStatusOk()
                    .bodyJson().satisfies(json -> {
                        assertThat(json).extractingPath("$.onboarded").isEqualTo(true);
                        assertThat(json).extractingPath("$.timezone").isEqualTo("Asia/Kolkata");
                        assertThat(json).extractingPath("$.hoursPerWeek").isEqualTo(6);
                    });
        }

        @Test
        void onboardingRejectsUnknownTimezonesAndOutOfRangeHours() {
            Session session = client.registerAndVerify(newAccount());

            assertThat(mvc.put().uri("/api/v1/me/onboarding")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + session.accessToken())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"timezone\":\"Mars/Olympus\",\"hoursPerWeek\":80}"))
                    .hasStatus(HttpStatus.BAD_REQUEST)
                    .bodyJson().extractingPath("$.errors[*].field")
                    .asArray().containsExactlyInAnyOrder("timezone", "hoursPerWeek");
        }

        @Test
        void meRequiresAuthentication() {
            assertThat(mvc.get().uri("/api/v1/me")).hasStatus(HttpStatus.UNAUTHORIZED);
        }
    }
}
