package com.collabze.common.storage;

import java.io.IOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Keeps files in a folder on the server's disk and serves them through {@link FilesController}.
 * <p>
 * Good for local development. On hosts with an ephemeral disk (Railway) files vanish on redeploy, so production
 * gets an S3-compatible implementation of {@link FileStorage} at launch (Phase 9).
 */
@Component
public class LocalDiskFileStorage implements FileStorage {

    static final String URL_PREFIX = "/api/v1/files/";

    private static final Logger log = LoggerFactory.getLogger(LocalDiskFileStorage.class);

    private final Path root;

    LocalDiskFileStorage(StorageProperties properties) {
        this.root = Path.of(properties.localDir()).toAbsolutePath().normalize();
    }

    @Override
    public void put(String key, byte[] content, String contentType) {
        Path target = resolve(StorageKeys.requireValid(key));
        try {
            Files.createDirectories(target.getParent());
            // Write to a temporary file first so a reader never sees half a file.
            Path temp = Files.createTempFile(target.getParent(), ".upload-", ".tmp");
            try {
                Files.write(temp, content);
                moveIntoPlace(temp, target);
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException ex) {
            throw new StorageException("Could not store " + key, ex);
        }
    }

    @Override
    public void delete(String key) {
        try {
            Files.deleteIfExists(resolve(StorageKeys.requireValid(key)));
        } catch (IOException ex) {
            // An orphaned file is harmless; do not fail the user's request over it.
            log.warn("Could not delete stored file {}", key, ex);
        }
    }

    @Override
    public String publicUrl(String key) {
        return URL_PREFIX + key;
    }

    /** The file for {@code key}, if the key is well formed and the file exists. */
    Optional<Path> find(String key) {
        if (!StorageKeys.isValid(key)) {
            return Optional.empty();
        }
        Path path = resolve(key);
        return Files.isRegularFile(path) ? Optional.of(path) : Optional.empty();
    }

    private Path resolve(String key) {
        Path path = root.resolve(key).normalize();
        // Belt and braces: StorageKeys already rejects "..", but never let a key escape the root folder.
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Storage key escapes the storage folder: " + key);
        }
        return path;
    }

    private static void moveIntoPlace(Path temp, Path target) throws IOException {
        try {
            Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException ex) {
            Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
        }
    }
}
