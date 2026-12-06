package com.collabze.idea;

import java.util.List;

/** One page of search results. {@code page} is zero-based. */
public record IdeaPage(List<IdeaSummary> items, int page, int size, long totalItems, int totalPages) {
}
