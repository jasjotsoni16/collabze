package com.collabze.common.storage;

import java.util.regex.Pattern;

/** The only key shape we accept: lowercase path segments, no {@code ..}, no leading slash. */
final class StorageKeys {

    private static final Pattern VALID = Pattern.compile("^[a-z0-9]+(?:[a-z0-9._-]*[a-z0-9])?(?:/[a-z0-9]+(?:[a-z0-9._-]*[a-z0-9])?)*$");

    private StorageKeys() {
    }

    static boolean isValid(String key) {
        return key != null && key.length() <= 200 && !key.contains("..") && VALID.matcher(key).matches();
    }

    static String requireValid(String key) {
        if (!isValid(key)) {
            throw new IllegalArgumentException("Invalid storage key: " + key);
        }
        return key;
    }
}
