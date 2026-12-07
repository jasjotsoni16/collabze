package com.collabze.task;

/**
 * Fractional ranks: strings over {@code 0-9a-z} compared byte by byte, never ending in {@code 0}, so there is
 * always room for another rank between two of them. Moving a card computes one new rank and rewrites one row.
 */
final class Rank {

    private static final String DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
    private static final int BASE = DIGITS.length();

    private Rank() {
    }

    /**
     * A rank strictly between {@code before} and {@code after}.
     *
     * @param before the rank just above, or null for the top of the column
     * @param after the rank just below, or null for the bottom of the column
     */
    static String between(String before, String after) {
        String a = before == null ? "" : before;
        if (after != null && a.compareTo(after) >= 0) {
            // Neighbours that moved meanwhile: fall back to "just below the one above".
            after = null;
        }
        return midpoint(a, after);
    }

    private static String midpoint(String a, String b) {
        if (b != null) {
            int common = 0;
            while (common < b.length() && digitAt(a, common) == b.charAt(common)) {
                common++;
            }
            if (common > 0) {
                return b.substring(0, common) + midpoint(a.length() > common ? a.substring(common) : "", b.substring(common));
            }
        }
        int low = a.isEmpty() ? 0 : DIGITS.indexOf(a.charAt(0));
        int high = b == null ? BASE : DIGITS.indexOf(b.charAt(0));
        if (high - low > 1) {
            return String.valueOf(DIGITS.charAt((low + high + 1) / 2));
        }
        if (b != null && b.length() > 1) {
            return b.substring(0, 1);
        }
        return DIGITS.charAt(low) + midpoint(a.length() > 1 ? a.substring(1) : "", null);
    }

    private static char digitAt(String value, int index) {
        return index < value.length() ? value.charAt(index) : '0';
    }
}
