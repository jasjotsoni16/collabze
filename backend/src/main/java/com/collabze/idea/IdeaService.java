package com.collabze.idea;

import com.collabze.common.error.ApiException;
import com.collabze.common.error.ConflictException;
import com.collabze.common.error.InvalidFieldException;
import com.collabze.common.error.NotFoundException;
import com.collabze.common.ratelimit.RateLimiter;
import com.collabze.skill.SkillService;
import java.time.Clock;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Public API of the idea module: posting, editing, closing, reading and searching ideas. */
@Service
public class IdeaService {

    /** Same limit as the post form's "skills you bring". */
    private static final int MAX_OWNER_SKILLS = 5;

    private final IdeaRepository ideas;
    private final IdeaSearch search;
    private final IdeaViews views;
    private final SkillService skills;
    private final RateLimiter rateLimiter;
    private final IdeaProperties properties;
    private final Clock clock;
    private final ApplicationEventPublisher events;

    IdeaService(IdeaRepository ideas, IdeaSearch search, IdeaViews views, SkillService skills,
            RateLimiter rateLimiter, IdeaProperties properties, Clock clock, ApplicationEventPublisher events) {
        this.ideas = ideas;
        this.search = search;
        this.views = views;
        this.skills = skills;
        this.rateLimiter = rateLimiter;
        this.properties = properties;
        this.clock = clock;
        this.events = events;
    }

    /**
     * Posts a new idea, OPEN straight away.
     *
     * @throws ApiException {@code too_many_ideas} when the owner already runs the maximum number of live ideas
     */
    @Transactional
    public IdeaDetail create(UUID ownerId, IdeaDraft draft) {
        rateLimiter.check("idea-create", ownerId.toString(), properties.createLimit());
        requireRoomForAnotherIdea(ownerId);
        Idea idea = new Idea(ownerId, clock.instant());
        apply(idea, draft);
        return views.detail(ideas.saveAndFlush(idea), ownerId);
    }

    /**
     * Replaces the idea's content. Roles sent with an id are kept (with their members); roles left out are removed.
     *
     * @param version the version the owner edited; if someone saved in between, 409 {@code stale_version}
     */
    @Transactional
    public IdeaDetail update(UUID ideaId, UUID userId, long version, IdeaDraft draft) {
        Idea idea = owned(ideaId, userId);
        if (!idea.getStatus().isActive()) {
            throw new ApiException(HttpStatus.CONFLICT, "Idea closed", "Reopen this idea before editing it.",
                    "idea_closed");
        }
        if (idea.getVersion() != version) {
            throw staleVersion();
        }
        apply(idea, draft);
        idea.touch(clock.instant());
        return views.detail(ideas.saveAndFlush(idea), userId);
    }

    /** Stops recruiting and hides the idea from Explore. Members and history are kept. */
    @Transactional
    public IdeaDetail close(UUID ideaId, UUID userId) {
        Idea idea = owned(ideaId, userId);
        if (!idea.getStatus().isActive()) {
            throw new ApiException(HttpStatus.CONFLICT, "Already closed", "This idea is already closed.",
                    "idea_closed");
        }
        return move(idea, IdeaStatus.ABANDONED, userId);
    }

    @Transactional
    public IdeaDetail reopen(UUID ideaId, UUID userId) {
        Idea idea = owned(ideaId, userId);
        if (idea.getStatus() != IdeaStatus.ABANDONED) {
            throw new ApiException(HttpStatus.CONFLICT, "Not closed", "Only a closed idea can be reopened.",
                    "idea_not_closed");
        }
        requireRoomForAnotherIdea(userId);
        return move(idea, IdeaStatus.OPEN, userId);
    }

    /**
     * Changes the stage of a live idea the owner runs: {@code IN_PROGRESS} stops recruiting while the team builds,
     * {@code TEAM_FORMING} recruits again, {@code SHIPPED} marks it finished (final).
     */
    @Transactional
    public IdeaDetail changeStatus(UUID ideaId, UUID userId, IdeaStatus target) {
        Idea idea = owned(ideaId, userId);
        IdeaStatus current = idea.getStatus();
        boolean allowed = switch (target) {
            case IN_PROGRESS -> IdeaStatus.RECRUITING.contains(current);
            case TEAM_FORMING -> current == IdeaStatus.IN_PROGRESS;
            case SHIPPED -> current.isActive();
            default -> false;
        };
        if (!allowed) {
            throw new ApiException(HttpStatus.CONFLICT, "Not possible now",
                    "An idea that is " + current.name().toLowerCase().replace('_', ' ') + " cannot move to "
                            + target.name().toLowerCase().replace('_', ' ') + ".",
                    "invalid_status_change");
        }
        return move(idea, target, userId);
    }

    private IdeaDetail move(Idea idea, IdeaStatus target, UUID userId) {
        IdeaStatus from = idea.getStatus();
        idea.changeStatus(target);
        idea.touch(clock.instant());
        Idea saved = ideas.saveAndFlush(idea);
        events.publishEvent(new IdeaStatusChanged(saved.getId(), saved.getTitle(), saved.getOwnerId(), from, target));
        return views.detail(saved, userId);
    }

    /**
     * Hands a live idea to another person (a member of its team; the team module checks that). The new owner's
     * job on the team becomes the owner role, and the skills of the role they filled become the owner's skills.
     *
     * @throws ApiException {@code too_many_ideas} when the new owner already runs the maximum number of live ideas
     */
    @Transactional
    public void transferOwnership(UUID ideaId, UUID fromUserId, UUID toUserId, String ownerRole, UUID roleId) {
        Idea idea = owned(ideaId, fromUserId);
        if (!idea.getStatus().isActive()) {
            throw new ApiException(HttpStatus.CONFLICT, "Already closed",
                    "A closed idea cannot change owner.", "idea_closed");
        }
        if (ideas.countByOwnerIdAndStatusIn(toUserId, IdeaStatus.ACTIVE) >= properties.maxActivePerOwner()) {
            throw new ApiException(HttpStatus.CONFLICT, "Too many live ideas",
                    "They already run " + properties.maxActivePerOwner() + " ideas, the most anyone can run at once.",
                    "too_many_ideas");
        }
        Set<UUID> roleSkills = idea.getRoles().stream()
                .filter(role -> role.getId().equals(roleId))
                .findFirst()
                .map(role -> role.getSkillIds().stream().limit(MAX_OWNER_SKILLS)
                        .collect(Collectors.toCollection(LinkedHashSet::new)))
                .orElseGet(LinkedHashSet::new);
        idea.handOver(toUserId, ownerRole);
        if (!roleSkills.isEmpty()) {
            idea.replaceSkills(IdeaSkill.Kind.OWNER, roleSkills);
        }
        idea.touch(clock.instant());
        ideas.saveAndFlush(idea);
    }

    /** The idea with its roles, for applications and teams. */
    @Transactional(readOnly = true)
    public IdeaRef ref(UUID ideaId) {
        return views.ref(find(ideaId));
    }

    @Transactional(readOnly = true)
    public java.util.Map<UUID, IdeaRef> refs(java.util.Collection<UUID> ideaIds) {
        return ideas.findAllById(ideaIds).stream().map(views::ref)
                .collect(Collectors.toMap(IdeaRef::id, Function.identity()));
    }

    /**
     * Takes one open place in a role as part of the caller's transaction.
     *
     * @return false when the role was already full; the caller must then roll back what it did
     */
    @Transactional
    public boolean claimPlace(UUID ideaId, UUID roleId) {
        boolean claimed = ideas.claimPlace(roleId) == 1;
        if (claimed) {
            ideas.markTeamForming(ideaId);
        }
        return claimed;
    }

    /** Gives a place back when a member leaves or is removed. */
    @Transactional
    public void releasePlace(UUID roleId) {
        ideas.releasePlace(roleId);
    }

    /** @param viewerId null for anonymous visitors */
    @Transactional(readOnly = true)
    public IdeaDetail detail(UUID ideaId, UUID viewerId) {
        return views.detail(find(ideaId), viewerId);
    }

    @Transactional(readOnly = true)
    public IdeaPage search(IdeaQuery query) {
        IdeaSearch.Result result = search.search(query);
        Map<UUID, Idea> loaded = ideas.findAllById(result.ids()).stream()
                .collect(Collectors.toMap(Idea::getId, Function.identity()));
        List<Idea> ordered = result.ids().stream().map(loaded::get).filter(java.util.Objects::nonNull).toList();
        int totalPages = (int) ((result.total() + query.size() - 1) / query.size());
        return new IdeaPage(views.summaries(ordered), query.page(), query.size(), result.total(), totalPages);
    }

    /** Every idea the user owns, newest first, in any status. */
    @Transactional(readOnly = true)
    public List<IdeaSummary> ownedBy(UUID ownerId) {
        return views.summaries(ideas.findByOwnerIdOrderByCreatedAtDesc(ownerId));
    }

    private void apply(Idea idea, IdeaDraft draft) {
        requireKnownSkills(draft);
        idea.describe(draft.title().trim(), draft.summary().trim(), blankToNull(draft.details()), draft.stage(),
                draft.ownerRole().trim());
        idea.commit(draft.hoursPerWeek(), draft.durationWeeks(), draft.timezoneFrom(), draft.timezoneTo());
        idea.replaceSkills(IdeaSkill.Kind.OWNER, new LinkedHashSet<>(draft.ownerSkillIds()));
        idea.replaceSkills(IdeaSkill.Kind.STACK, new LinkedHashSet<>(draft.stackSkillIds()));
        applyRoles(idea, draft.roles());
        idea.refreshRoleTitles();
    }

    private void applyRoles(Idea idea, List<IdeaDraft.RoleDraft> drafts) {
        Map<UUID, IdeaRole> existing = new HashMap<>();
        idea.getRoles().forEach(role -> existing.put(role.getId(), role));
        Set<UUID> kept = new HashSet<>();
        Map<IdeaRole, Integer> positions = new HashMap<>();

        for (int i = 0; i < drafts.size(); i++) {
            IdeaDraft.RoleDraft draft = drafts.get(i);
            IdeaRole role;
            if (draft.id() == null) {
                role = new IdeaRole(idea);
                idea.getRoles().add(role);
            } else {
                role = existing.get(draft.id());
                if (role == null || !kept.add(draft.id())) {
                    throw new InvalidFieldException("roles[" + i + "]",
                            "This role is no longer part of the idea. Reload and try again.");
                }
                if (draft.slots() < role.getFilled()) {
                    throw new InvalidFieldException("roles[" + i + "].slots",
                            "This role already has " + role.getFilled() + " members; keep at least that many places.");
                }
            }
            role.update(draft.title().trim(), blankToNull(draft.description()), draft.slots(), i,
                    new LinkedHashSet<>(draft.skillIds()));
            positions.put(role, i);
        }

        for (IdeaRole role : existing.values()) {
            if (!kept.contains(role.getId()) && role.getFilled() > 0) {
                throw new ConflictException("The role \"" + role.getTitle() + "\" has members and cannot be removed.");
            }
        }
        idea.getRoles().removeIf(role -> !positions.containsKey(role));
        idea.getRoles().sort(Comparator.comparing(positions::get));
    }

    private void requireKnownSkills(IdeaDraft draft) {
        check("ownerSkillIds", draft.ownerSkillIds());
        check("stackSkillIds", draft.stackSkillIds());
        for (int i = 0; i < draft.roles().size(); i++) {
            check("roles[" + i + "].skillIds", draft.roles().get(i).skillIds());
        }
    }

    private void check(String field, List<UUID> ids) {
        if (skills.findAll(ids).size() != new HashSet<>(ids).size()) {
            throw new InvalidFieldException(field, "One of these skills does not exist. Reload and try again.");
        }
    }

    private void requireRoomForAnotherIdea(UUID ownerId) {
        if (ideas.countByOwnerIdAndStatusIn(ownerId, IdeaStatus.ACTIVE) >= properties.maxActivePerOwner()) {
            throw new ApiException(HttpStatus.CONFLICT, "Too many live ideas",
                    "You can run up to " + properties.maxActivePerOwner()
                            + " ideas at once. Close one before posting another.",
                    "too_many_ideas");
        }
    }

    private Idea find(UUID ideaId) {
        return ideas.findById(ideaId).orElseThrow(() -> new NotFoundException("Idea not found."));
    }

    private Idea owned(UUID ideaId, UUID userId) {
        Idea idea = find(ideaId);
        if (!idea.getOwnerId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not your idea", "Only the owner can change this idea.",
                    "not_owner");
        }
        return idea;
    }

    private static ApiException staleVersion() {
        return new ApiException(HttpStatus.CONFLICT, "Changed elsewhere",
                "This idea was saved somewhere else since you opened it. Reload to see the latest version.",
                "stale_version");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
