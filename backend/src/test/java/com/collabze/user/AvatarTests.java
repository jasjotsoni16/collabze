package com.collabze.user;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import com.collabze.support.TestUsers;
import com.collabze.support.TestUsers.SignedInUser;
import com.jayway.jsonpath.JsonPath;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@IntegrationTest
class AvatarTests {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    SignedInUser riya;

    @BeforeEach
    void setUp() {
        riya = new TestUsers(mvc, mailer).signUp();
    }

    @Test
    void anUploadIsStoredAsASquareJpegAndServedPubliclyWithLongCaching() throws IOException {
        MvcTestResult uploaded = upload(png(600, 400));

        assertThat(uploaded).hasStatusOk();
        String avatarUrl = JsonPath.read(TestUsers.bodyOf(uploaded), "$.avatarUrl");
        assertThat(avatarUrl).startsWith("/api/v1/files/avatars/" + riya.id() + "/").endsWith(".jpg");

        MvcTestResult file = mvc.get().uri(avatarUrl).exchange();
        assertThat(file).hasStatusOk()
                .hasContentType("image/jpeg")
                .hasHeader(HttpHeaders.CACHE_CONTROL, "max-age=31536000, public, immutable")
                .hasHeader("X-Content-Type-Options", "nosniff");
        BufferedImage stored = ImageIO.read(new ByteArrayInputStream(file.getResponse().getContentAsByteArray()));
        assertThat(stored.getWidth()).isEqualTo(AvatarImages.SIZE);
        assertThat(stored.getHeight()).isEqualTo(AvatarImages.SIZE);

        assertThat(mvc.get().uri("/api/v1/users/" + riya.username()))
                .bodyJson().extractingPath("$.avatarUrl").isEqualTo(avatarUrl);
    }

    @Test
    void replacingThePictureDeletesTheOldFile() {
        String first = JsonPath.read(TestUsers.bodyOf(upload(png(300, 300))), "$.avatarUrl");
        String second = JsonPath.read(TestUsers.bodyOf(upload(png(300, 300))), "$.avatarUrl");

        assertThat(second).isNotEqualTo(first);
        assertThat(mvc.get().uri(first)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri(second)).hasStatusOk();
    }

    @Test
    void removingThePictureClearsItAndDeletesTheFile() {
        String url = JsonPath.read(TestUsers.bodyOf(upload(png(300, 300))), "$.avatarUrl");

        assertThat(mvc.delete().uri("/api/v1/me/avatar").header(HttpHeaders.AUTHORIZATION, riya.bearer()))
                .hasStatusOk().bodyJson().extractingPath("$.avatarUrl").isNull();
        assertThat(mvc.get().uri(url)).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void filesThatAreNotPicturesAreRejected() {
        assertThat(upload(new MockMultipartFile("file", "notes.png", "image/png", "not an image".getBytes())))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson().extractingPath("$.errors[0].field").isEqualTo("avatar");
    }

    @Test
    void tinyPicturesAreRejected() {
        assertThat(upload(png(32, 32)))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson().extractingPath("$.errors[0].message")
                .isEqualTo("This picture is too small. Use one at least 64×64 pixels.");
    }

    @Test
    void uploadingRequiresSigningIn() {
        assertThat(mvc.post().uri("/api/v1/me/avatar").multipart().file(png(100, 100)))
                .hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void unknownAndMalformedFileKeysAre404() {
        assertThat(mvc.get().uri("/api/v1/files/avatars/nothing.jpg")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri("/api/v1/files/Avatars/UPPER.jpg")).hasStatus(HttpStatus.NOT_FOUND);
    }

    private MvcTestResult upload(MockMultipartFile file) {
        return mvc.post().uri("/api/v1/me/avatar").header(HttpHeaders.AUTHORIZATION, riya.bearer())
                .multipart().file(file).exchange();
    }

    static MockMultipartFile png(int width, int height) {
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        g.setColor(new Color(40, 90, 200));
        g.fillRect(0, 0, width, height);
        g.dispose();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try {
            ImageIO.write(image, "png", bytes);
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
        return new MockMultipartFile("file", "me.png", "image/png", bytes.toByteArray());
    }
}
