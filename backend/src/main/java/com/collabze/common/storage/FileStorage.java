package com.collabze.common.storage;

/**
 * Where uploaded files live. Callers choose the key (for example {@code avatars/<user>/<random>.jpg}) and store
 * only the key in the database; {@link #publicUrl} turns it into something a browser can load.
 * <p>
 * Keys are never reused: a changed file gets a new key, so its URL can be cached forever.
 */
public interface FileStorage {

    /**
     * Stores {@code content} under {@code key}, replacing anything already there.
     *
     * @throws StorageException if the file could not be written
     */
    void put(String key, byte[] content, String contentType);

    /** Removes the file. Missing files are ignored. */
    void delete(String key);

    /** URL the browser uses to load the file. */
    String publicUrl(String key);
}
