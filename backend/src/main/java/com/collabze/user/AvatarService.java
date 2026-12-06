package com.collabze.user;

import com.collabze.common.error.InvalidFieldException;
import com.collabze.common.ratelimit.RateLimiter;
import com.collabze.common.storage.FileStorage;
import java.io.IOException;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Uploading and removing profile pictures.
 * <p>
 * Not transactional on purpose: the file is written before the database points at it, and the old file is
 * deleted only after the database stopped pointing at it. A crash in between leaves at worst an orphaned file,
 * never a profile that links to a missing picture.
 */
@Service
class AvatarService {

    private final UserService userService;
    private final AvatarImages images;
    private final FileStorage storage;
    private final RateLimiter rateLimiter;
    private final ProfileProperties properties;

    AvatarService(UserService userService, AvatarImages images, FileStorage storage, RateLimiter rateLimiter,
            ProfileProperties properties) {
        this.userService = userService;
        this.images = images;
        this.storage = storage;
        this.rateLimiter = rateLimiter;
        this.properties = properties;
    }

    UserAccount upload(UUID userId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidFieldException(AvatarImages.FIELD, "Choose a picture to upload.");
        }
        rateLimiter.check("avatar-upload", userId.toString(), properties.avatarUploadLimit());
        byte[] jpeg = images.toAvatarJpeg(read(file));
        // A fresh key per upload: the URL changes with the picture, so browsers may cache each URL forever.
        String key = "avatars/" + userId + "/" + UUID.randomUUID() + ".jpg";
        storage.put(key, jpeg, "image/jpeg");
        String previous;
        try {
            previous = userService.replaceAvatarKey(userId, key);
        } catch (RuntimeException ex) {
            storage.delete(key);
            throw ex;
        }
        deleteIfPresent(previous);
        return userService.get(userId);
    }

    UserAccount remove(UUID userId) {
        deleteIfPresent(userService.replaceAvatarKey(userId, null));
        return userService.get(userId);
    }

    private void deleteIfPresent(String key) {
        if (key != null) {
            storage.delete(key);
        }
    }

    private static byte[] read(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException ex) {
            throw new InvalidFieldException(AvatarImages.FIELD, "The upload did not finish. Try again.");
        }
    }
}
