package com.collabze.idea;

import java.util.List;
import java.util.UUID;

/**
 * Explore filters. Null or empty values do not filter.
 *
 * @param text     free text, matched against title, pitch and role titles (web-search syntax: quotes, -word, or)
 * @param skillIds ideas whose roles or stack use any of these skills
 * @param maxHours ideas asking at most this many hours per week
 * @param maxWeeks ideas planned for at most this many weeks
 */
public record IdeaQuery(String text, List<UUID> skillIds, IdeaStage stage, Integer maxHours, Integer maxWeeks,
        int page, int size) {
}
