package com.collabze.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.support.RecordingMailer;
import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Drives the auth API the way the SPA does: JSON bodies, refresh cookie, Origin header. */
class AuthTestClient {

    static final String ORIGIN = "http://localhost:5173";
    static final String PASSWORD = "correct horse battery";

    private final MockMvcTester mvc;
    private final RecordingMailer mailer;

    AuthTestClient(MockMvcTester mvc, RecordingMailer mailer) {
        this.mvc = mvc;
        this.mailer = mailer;
    }

    /** A unique, valid email/username pair so tests in one class never collide. */
    static Account newAccount() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        return new Account("user-" + suffix + "@example.com", "user_" + suffix, "Test User " + suffix);
    }

    MvcTestResult register(Account account) {
        return post("/api/v1/auth/register", """
                {"email":"%s","username":"%s","displayName":"%s","password":"%s"}
                """.formatted(account.email(), account.username(), account.displayName(), PASSWORD));
    }

    /** Registers, follows the verification link and returns the signed-in session. */
    Session registerAndVerify(Account account) {
        assertThat(register(account)).hasStatus(HttpStatus.ACCEPTED);
        MvcTestResult verified = post("/api/v1/auth/verify-email",
                "{\"token\":\"%s\"}".formatted(mailer.lastTokenFor(account.email())));
        assertThat(verified).hasStatusOk();
        return session(verified);
    }

    MvcTestResult login(String email, String password) {
        return post("/api/v1/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password));
    }

    MvcTestResult refresh(String refreshToken) {
        return mvc.post().uri("/api/v1/auth/refresh")
                .header(HttpHeaders.ORIGIN, ORIGIN)
                .cookie(new Cookie(AuthController.REFRESH_COOKIE, refreshToken))
                .exchange();
    }

    MvcTestResult logout(String refreshToken) {
        return mvc.post().uri("/api/v1/auth/logout")
                .header(HttpHeaders.ORIGIN, ORIGIN)
                .cookie(new Cookie(AuthController.REFRESH_COOKIE, refreshToken))
                .exchange();
    }

    MvcTestResult me(String accessToken) {
        return mvc.get().uri("/api/v1/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken).exchange();
    }

    MvcTestResult post(String uri, String json) {
        return mvc.post().uri(uri).contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    MvcTestResult authorizedPost(String uri, String accessToken, String json) {
        return mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    /** Access token from the body and refresh token from {@code Set-Cookie} (null if the response set none). */
    static Session session(MvcTestResult result) {
        String body = contentOf(result);
        return new Session(JsonPath.read(body, "$.accessToken"), refreshCookieValue(result));
    }

    static String refreshCookieValue(MvcTestResult result) {
        String header = result.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        if (header == null || !header.startsWith(AuthController.REFRESH_COOKIE + "=")) {
            return null;
        }
        String value = header.substring(AuthController.REFRESH_COOKIE.length() + 1, header.indexOf(';'));
        return value.isEmpty() ? null : value;
    }

    static String contentOf(MvcTestResult result) {
        try {
            return result.getResponse().getContentAsString();
        } catch (java.io.UnsupportedEncodingException ex) {
            throw new IllegalStateException(ex);
        }
    }

    record Account(String email, String username, String displayName) {
    }

    record Session(String accessToken, String refreshToken) {
    }
}
