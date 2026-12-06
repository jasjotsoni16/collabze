package com.collabze.user;

import com.collabze.common.error.InvalidFieldException;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.Rectangle;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import org.springframework.stereotype.Component;

/**
 * Turns an uploaded picture into the stored avatar: a centred square, {@value #SIZE}×{@value #SIZE} px, JPEG.
 * <p>
 * Re-encoding means we never serve the uploaded bytes: no hidden payloads, no EXIF (location, camera serial),
 * one predictable format and size. Only the centre square is decoded, and large images are subsampled while
 * decoding, so a huge upload cannot make the server allocate a huge bitmap.
 */
@Component
class AvatarImages {

    static final int SIZE = 256;
    static final String FIELD = "avatar";

    private static final int MIN_SIDE = 64;
    private static final long MAX_PIXELS = 50_000_000;
    private static final Set<String> FORMATS = Set.of("jpeg", "png", "gif");

    byte[] toAvatarJpeg(byte[] upload) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(upload))) {
            ImageReader reader = readerFor(input);
            try {
                reader.setInput(input, true, true);
                BufferedImage square = readCentreSquare(reader);
                return encodeJpeg(scale(square));
            } finally {
                reader.dispose();
            }
        } catch (IOException | RuntimeException ex) {
            if (ex instanceof InvalidFieldException invalid) {
                throw invalid;
            }
            throw notAnImage();
        }
    }

    private static ImageReader readerFor(ImageInputStream input) {
        if (input == null) {
            throw notAnImage();
        }
        Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
        while (readers.hasNext()) {
            ImageReader reader = readers.next();
            try {
                if (FORMATS.contains(reader.getFormatName().toLowerCase(Locale.ROOT))) {
                    return reader;
                }
            } catch (IOException ignored) {
                // try the next reader
            }
            reader.dispose();
        }
        throw notAnImage();
    }

    private static BufferedImage readCentreSquare(ImageReader reader) throws IOException {
        int width = reader.getWidth(0);
        int height = reader.getHeight(0);
        if ((long) width * height > MAX_PIXELS) {
            throw new InvalidFieldException(FIELD, "This picture is too large. Use one under 50 megapixels.");
        }
        if (width < MIN_SIDE || height < MIN_SIDE) {
            throw new InvalidFieldException(FIELD, "This picture is too small. Use one at least 64×64 pixels.");
        }
        int side = Math.min(width, height);
        ImageReadParam param = reader.getDefaultReadParam();
        param.setSourceRegion(new Rectangle((width - side) / 2, (height - side) / 2, side, side));
        // Decode at no less than twice the target size, then scale smoothly the rest of the way.
        int step = Math.max(1, side / (SIZE * 2));
        param.setSourceSubsampling(step, step, 0, 0);
        return reader.read(0, param);
    }

    /** Draws onto an opaque RGB canvas: JPEG has no transparency, so transparent pixels become white. */
    private static BufferedImage scale(BufferedImage source) {
        BufferedImage target = new BufferedImage(SIZE, SIZE, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = target.createGraphics();
        try {
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, SIZE, SIZE);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.drawImage(source, 0, 0, SIZE, SIZE, null);
        } finally {
            g.dispose();
        }
        return target;
    }

    private static byte[] encodeJpeg(BufferedImage image) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (MemoryCacheImageOutputStream output = new MemoryCacheImageOutputStream(bytes)) {
            writer.setOutput(output);
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(0.86f);
            writer.write(null, new IIOImage(image, null, null), param);
        } finally {
            writer.dispose();
        }
        return bytes.toByteArray();
    }

    private static InvalidFieldException notAnImage() {
        return new InvalidFieldException(FIELD, "We could not read this file as a picture. Use a JPEG or PNG.");
    }
}
