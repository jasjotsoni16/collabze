package com.collabze.skill;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Public API of the skill module.
 * <p>
 * The list only changes through Flyway migrations, which run before the application starts, so it is read once
 * and kept in memory. Every profile and idea lookup then resolves skills without a query.
 */
@Service
public class SkillService {

    private static final Comparator<SkillView> DISPLAY_ORDER = Comparator
            .comparing(SkillView::category)
            .thenComparing(SkillView::name, String.CASE_INSENSITIVE_ORDER);

    private final SkillRepository skills;
    private volatile Catalog catalog;

    SkillService(SkillRepository skills) {
        this.skills = skills;
    }

    /** Every skill, grouped by category in display order, then by name. */
    public List<SkillView> all() {
        return catalog().ordered();
    }

    public Optional<SkillView> find(UUID id) {
        return Optional.ofNullable(catalog().byId().get(id));
    }

    /** Looks up skills by their URL slug (e.g. {@code spring-boot}); unknown slugs are skipped. */
    public List<SkillView> findBySlugs(Collection<String> slugs) {
        Map<String, SkillView> bySlug = catalog().bySlug();
        return slugs.stream().distinct().map(bySlug::get).filter(java.util.Objects::nonNull).toList();
    }

    /** The skills among {@code ids} that exist; unknown ids are simply absent from the map. */
    public Map<UUID, SkillView> findAll(Collection<UUID> ids) {
        Map<UUID, SkillView> byId = catalog().byId();
        return ids.stream()
                .distinct()
                .filter(byId::containsKey)
                .collect(Collectors.toMap(Function.identity(), byId::get));
    }

    private Catalog catalog() {
        Catalog current = catalog;
        if (current == null) {
            // Two threads may both load on first use; both results are identical, so no lock is needed.
            current = load();
            catalog = current;
        }
        return current;
    }

    private Catalog load() {
        List<SkillView> ordered = skills.findAll().stream().map(Skill::toView).sorted(DISPLAY_ORDER).toList();
        Map<UUID, SkillView> byId = ordered.stream().collect(Collectors.toUnmodifiableMap(SkillView::id, s -> s));
        Map<String, SkillView> bySlug = ordered.stream().collect(Collectors.toUnmodifiableMap(SkillView::slug, s -> s));
        return new Catalog(ordered, byId, bySlug);
    }

    record Catalog(List<SkillView> ordered, Map<UUID, SkillView> byId, Map<String, SkillView> bySlug) {
    }
}
