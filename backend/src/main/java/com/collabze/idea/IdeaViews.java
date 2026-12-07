package com.collabze.idea;

import com.collabze.skill.SkillService;
import com.collabze.skill.SkillView;
import com.collabze.user.UserService;
import com.collabze.user.UserService.Member;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Turns entities into the public records, loading owners in one query per batch. */
@Component
class IdeaViews {

    private final UserService users;
    private final SkillService skills;
    private final IdeaMembership membership;

    IdeaViews(UserService users, SkillService skills, IdeaMembership membership) {
        this.users = users;
        this.skills = skills;
        this.membership = membership;
    }

    List<IdeaSummary> summaries(List<Idea> ideas) {
        Map<UUID, Member> owners = users.members(ideas.stream().map(Idea::getOwnerId).toList());
        return ideas.stream().map(idea -> summary(idea, owners.get(idea.getOwnerId()))).toList();
    }

    IdeaDetail detail(Idea idea, UUID viewerId) {
        Member owner = users.members(List.of(idea.getOwnerId())).get(idea.getOwnerId());
        IdeaSummary s = summary(idea, owner);
        boolean isOwner = idea.getOwnerId().equals(viewerId);
        boolean isMember = isOwner || (viewerId != null && membership.isMember(idea.getId(), viewerId));
        boolean canSeeDetails = isMember;
        return new IdeaDetail(s.id(), s.title(), s.summary(), s.stage(), s.status(), s.owner(), s.roles(), s.stack(),
                s.commitment(), s.createdAt(), idea.getUpdatedAt(), canSeeDetails ? idea.getDetails() : null,
                new IdeaDetail.Viewer(isOwner, isMember, canSeeDetails), idea.getVersion());
    }

    IdeaRef ref(Idea idea) {
        return new IdeaRef(idea.getId(), idea.getOwnerId(), idea.getTitle(), idea.getStatus(), idea.getOwnerRole(),
                idea.getRoles().stream()
                        .map(role -> new IdeaRef.Role(role.getId(), role.getTitle(), role.getSlots(), role.getFilled(),
                                java.util.Set.copyOf(role.getSkillIds())))
                        .toList());
    }

    private IdeaSummary summary(Idea idea, Member owner) {
        List<IdeaSummary.Role> roles = idea.getRoles().stream()
                .map(role -> new IdeaSummary.Role(role.getId(), role.getTitle(), role.getDescription(),
                        role.getSlots(), role.getFilled(), skillList(role.getSkillIds())))
                .toList();
        return new IdeaSummary(
                idea.getId(), idea.getTitle(), idea.getSummary(), idea.getStage(), idea.getStatus(),
                new IdeaSummary.Owner(owner.id(), owner.username(), owner.displayName(), owner.avatarUrl(),
                        idea.getOwnerRole(), skillList(idea.skillIds(IdeaSkill.Kind.OWNER))),
                roles,
                skillList(idea.skillIds(IdeaSkill.Kind.STACK)),
                new IdeaSummary.Commitment(idea.getHoursPerWeek(), idea.getDurationWeeks(), idea.getTimezoneFrom(),
                        idea.getTimezoneTo()),
                idea.getCreatedAt());
    }

    /** Skills in catalogue order (category, then name), so lists look the same everywhere. */
    private List<SkillView> skillList(Collection<UUID> ids) {
        Map<UUID, SkillView> found = skills.findAll(ids);
        return skills.all().stream().map(skill -> found.get(skill.id())).filter(Objects::nonNull).toList();
    }
}
