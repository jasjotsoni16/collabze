package com.collabze.common.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class LocalDiskFileStorageTests {

    @TempDir
    Path root;

    private LocalDiskFileStorage storage() {
        return new LocalDiskFileStorage(new StorageProperties(root.toString()));
    }

    @Test
    void storesFindsAndDeletes() throws IOException {
        LocalDiskFileStorage storage = storage();

        storage.put("avatars/u1/a.jpg", new byte[] {1, 2, 3}, "image/jpeg");

        Path file = storage.find("avatars/u1/a.jpg").orElseThrow();
        assertThat(Files.readAllBytes(file)).containsExactly(1, 2, 3);
        assertThat(storage.publicUrl("avatars/u1/a.jpg")).isEqualTo("/api/v1/files/avatars/u1/a.jpg");

        storage.delete("avatars/u1/a.jpg");
        assertThat(storage.find("avatars/u1/a.jpg")).isEmpty();
        storage.delete("avatars/u1/a.jpg");  // deleting twice is fine
    }

    @Test
    void leavesNoTemporaryFilesBehind() throws IOException {
        storage().put("avatars/u1/a.jpg", new byte[] {1}, "image/jpeg");

        try (var files = Files.list(root.resolve("avatars/u1"))) {
            assertThat(files).extracting(p -> p.getFileName().toString()).containsExactly("a.jpg");
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"../secret", "avatars/../../secret", "/etc/passwd", "avatars//a.jpg", "Avatars/a.jpg",
            "avatars/a.jpg/", ".hidden", "avatars/%2e%2e/a.jpg", ""})
    void rejectsKeysOutsideTheAllowedShape(String key) {
        LocalDiskFileStorage storage = storage();

        assertThat(storage.find(key)).isEmpty();
        assertThatThrownBy(() -> storage.put(key, new byte[] {1}, "image/jpeg"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
