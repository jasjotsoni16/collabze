package com.collabze.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.collabze.common.error.InvalidFieldException;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

class AvatarImagesTests {

    private final AvatarImages images = new AvatarImages();

    @Test
    void keepsTheCentreSquare() throws IOException {
        // Left and right thirds red, centre blue: the centre square of a 900×300 image is all blue.
        BufferedImage wide = new BufferedImage(900, 300, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = wide.createGraphics();
        g.setColor(Color.RED);
        g.fillRect(0, 0, 900, 300);
        g.setColor(Color.BLUE);
        g.fillRect(300, 0, 300, 300);
        g.dispose();

        BufferedImage avatar = decode(images.toAvatarJpeg(encode(wide, "png")));

        assertThat(avatar.getWidth()).isEqualTo(256);
        assertThat(avatar.getHeight()).isEqualTo(256);
        assertThat(new Color(avatar.getRGB(5, 128)).getBlue()).isGreaterThan(200);
        assertThat(new Color(avatar.getRGB(250, 128)).getRed()).isLessThan(60);
    }

    @Test
    void transparentPixelsBecomeWhite() throws IOException {
        BufferedImage transparent = new BufferedImage(200, 200, BufferedImage.TYPE_INT_ARGB);

        BufferedImage avatar = decode(images.toAvatarJpeg(encode(transparent, "png")));

        Color centre = new Color(avatar.getRGB(128, 128));
        assertThat(centre.getRed()).isGreaterThan(245);
        assertThat(centre.getGreen()).isGreaterThan(245);
        assertThat(centre.getBlue()).isGreaterThan(245);
    }

    @Test
    void largePicturesAreScaledDown() throws IOException {
        BufferedImage large = new BufferedImage(3000, 2000, BufferedImage.TYPE_INT_RGB);

        byte[] jpeg = images.toAvatarJpeg(encode(large, "jpeg"));

        assertThat(decode(jpeg).getWidth()).isEqualTo(256);
        assertThat(jpeg.length).isLessThan(50_000);
    }

    @Test
    void acceptsGif() throws IOException {
        BufferedImage gif = new BufferedImage(100, 100, BufferedImage.TYPE_BYTE_INDEXED);

        assertThat(decode(images.toAvatarJpeg(encode(gif, "gif"))).getWidth()).isEqualTo(256);
    }

    @Test
    void rejectsAnythingElse() {
        assertThatThrownBy(() -> images.toAvatarJpeg("<svg xmlns='http://www.w3.org/2000/svg'/>".getBytes()))
                .isInstanceOfSatisfying(InvalidFieldException.class, ex -> assertThat(ex.field()).isEqualTo("avatar"));
        assertThatThrownBy(() -> images.toAvatarJpeg(new byte[0])).isInstanceOf(InvalidFieldException.class);
    }

    @Test
    void rejectsATruncatedFile() throws IOException {
        byte[] png = encode(new BufferedImage(300, 300, BufferedImage.TYPE_INT_RGB), "png");
        byte[] truncated = java.util.Arrays.copyOf(png, png.length / 2);

        assertThatThrownBy(() -> images.toAvatarJpeg(truncated)).isInstanceOf(InvalidFieldException.class);
    }

    private static byte[] encode(BufferedImage image, String format) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        assertThat(ImageIO.write(image, format, out)).isTrue();
        return out.toByteArray();
    }

    private static BufferedImage decode(byte[] bytes) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(bytes));
    }
}
