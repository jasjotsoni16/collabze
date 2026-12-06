package com.collabze.common.storage;

/** Storing or removing a file failed for a reason the user cannot fix (disk, network, credentials). */
public class StorageException extends RuntimeException {

    public StorageException(String message, Throwable cause) {
        super(message, cause);
    }
}
