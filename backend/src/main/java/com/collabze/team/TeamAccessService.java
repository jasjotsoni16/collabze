package com.collabze.team;

import com.collabze.common.error.NotFoundException;
import com.collabze.idea.IdeaMembership;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The one place that decides who may see a team's private resources. Every team-scoped operation (members,
 * chat, tasks) goes through {@link #requireMember}. Non-members get 404, never 403, so a team's existence
 * does not leak.
 */
@Service
public class TeamAccessService implements IdeaMembership {

    private final TeamStore store;

    TeamAccessService(TeamStore store) {
        this.store = store;
    }

    /** @throws NotFoundException unless the user is a current member */
    @Transactional(readOnly = true)
    public TeamMembership requireMember(UUID teamId, UUID userId) {
        return store.activeMember(teamId, userId)
                .map(row -> new TeamMembership(row.teamId(), row.ideaId(), row.userId(), row.teamRole()))
                .orElseThrow(TeamAccessService::notFound);
    }

    /** @throws NotFoundException unless the user is the team's owner (members get 404 too: they cannot manage) */
    @Transactional(readOnly = true)
    public TeamMembership requireOwner(UUID teamId, UUID userId) {
        TeamMembership membership = requireMember(teamId, userId);
        if (!membership.isOwner()) {
            throw notFound();
        }
        return membership;
    }

    /** For checks that must not throw, such as a WebSocket SUBSCRIBE. */
    @Transactional(readOnly = true)
    public boolean isActiveMember(UUID teamId, UUID userId) {
        return store.activeMember(teamId, userId).isPresent();
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isMember(UUID ideaId, UUID userId) {
        return store.isActiveMemberOfIdea(ideaId, userId);
    }

    static NotFoundException notFound() {
        return new NotFoundException("Team not found.");
    }
}
