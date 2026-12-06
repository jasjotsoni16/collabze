package com.collabze.support;

import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import java.io.UnsupportedEncodingException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/**
 * Creates verified, signed-in accounts through the real API, for tests outside the auth module.
 * (Auth's own tests use {@code AuthTestClient}, which also covers cookies and refresh.)
 */
public final class TestUsers {

    private final MockMvcTester mvc;
    private final RecordingMailer mailer;

    public TestUsers(MockMvcTester mvc, RecordingMailer mailer) {
        this.mvc = mvc;
        this.mailer = mailer;
    }

    /** Registers a unique account and follows the verification link. */
    public SignedInUser signUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String email = "member-" + suffix + "@example.com";
        String username = "member_" + suffix;
        MvcTestResult registered = postJson("/api/v1/auth/register", """
                {"email":"%s","username":"%s","displayName":"Member %s","password":"correct horse battery"}
                """.formatted(email, username, suffix));
        assertThat(registered).hasStatus(HttpStatus.ACCEPTED);

        MvcTestResult verified = postJson("/api/v1/auth/verify-email",
                "{\"token\":\"%s\"}".formatted(mailer.lastTokenFor(email)));
        assertThat(verified).hasStatusOk();
        String body = bodyOf(verified);
        return new SignedInUser(UUID.fromString(JsonPath.read(body, "$.user.id")), username, email,
                JsonPath.read(body, "$.accessToken"));
    }

    private MvcTestResult postJson(String uri, String json) {
        return mvc.post().uri(uri).contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    public static String bodyOf(MvcTestResult result) {
        try {
            return result.getResponse().getContentAsString();
        } catch (UnsupportedEncodingException ex) {
            throw new IllegalStateException(ex);
        }
    }

    public record SignedInUser(UUID id, String username, String email, String accessToken) {

        public String bearer() {
            return "Bearer " + accessToken;
        }
    }
}
