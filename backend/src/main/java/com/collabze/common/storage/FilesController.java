package com.collabze.common.storage;

import com.collabze.common.error.NotFoundException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/**
 * Serves files kept by {@link LocalDiskFileStorage}. Public: uploaded files are public by design (avatars).
 * Keys never change content, so responses may be cached for a year.
 */
@RestController
class FilesController {

    private final LocalDiskFileStorage storage;

    FilesController(LocalDiskFileStorage storage) {
        this.storage = storage;
    }

    @GetMapping(LocalDiskFileStorage.URL_PREFIX + "{*key}")
    ResponseEntity<Resource> get(@PathVariable String key) throws IOException {
        String cleanKey = key.startsWith("/") ? key.substring(1) : key;
        Path file = storage.find(cleanKey).orElseThrow(() -> new NotFoundException("File not found."));
        MediaType type = MediaTypeFactory.getMediaType(file.getFileName().toString())
                .orElse(MediaType.APPLICATION_OCTET_STREAM);
        return ResponseEntity.ok()
                .contentType(type)
                .contentLength(Files.size(file))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .header("X-Content-Type-Options", "nosniff")
                .body(new FileSystemResource(file));
    }
}
