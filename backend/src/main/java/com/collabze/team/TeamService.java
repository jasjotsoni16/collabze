package com.collabze.team;

import com.collabze.common.error.ApiException;
import com.collabze.common.error.NotFoundException;
import com.collabze.idea.IdeaRef;
import com.collabze.idea.IdeaService;
import com.collabze.user.UserService;
import com.collabze.user.UserService.Member;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Public API of the team module: joining, reading, leaving and removing members. */
@Service
public class TeamService {

    /** Members with no activity for this long are flagged inactive (computed on read, no scheduler). */
    public static final Duration INACTIVE_AFTER = Duration.ofDays(7);
    private static final Duration ACTIVITY_RESOLUTION = Duration.ofHours(1);

    private final TeamStore store;
    private final TeamAccessService access;
    private final IdeaService ideas;
    private final UserService users;
    private final Clock clock;

    TeamService(TeamStore store, TeamAccessService access, IdeaService ideas, UserService users, Clock clock) {
        this.store = store;
        this.access = access;
        this.ideas = ideas;
        this.users = users;
        this.clock = clock;
    }

    /**
     * Adds an accepted applicant to the idea's team, creating the team (with the owner) on the first acceptance.
     * Runs inside the caller's transaction, so the place, the application and the membership commit together.
     *
     * @return the team id
     * @throws ApiException {@code already_member} if the user is already on the team
     */
    @Transactional
    public UUID join(IdeaRef idea, UUID userId, UUID roleId, String roleTitle) {
        Instant now = clock.instant();
        UUID teamId = store.ensureTeam(idea.id(), truncate(idea.title(), 100), now);
        store.join(teamId, idea.ownerId(), null, truncate(idea.ownerRole(), 60), TeamRole.OWNER, now);
        if (!store.join(teamId, userId, roleId, roleTitle, TeamRole.MEMBER, now)) {
            throw new ApiException(HttpStatus.CONFLICT, "Already on the team",
                    "This person is already on the team.", "already_member");
        }
        return teamId;
    }

    @Transactional(readOnly = true)
    public java.util.Optional<UUID> teamIdForIdea(UUID ideaId) {
        return store.findTeamIdByIdea(ideaId);
    }

    /** The teams I am on, newest first. */
    @Transactional(readOnly = true)
    public List<TeamSummary> myTeams(UUID userId) {
        List<TeamStore.MemberRow> rows = store.membershipsOf(userId);
        Map<UUID, IdeaRef> refs = ideas.refs(rows.stream().map(TeamStore.MemberRow::ideaId).toList());
        return rows.stream()
                .filter(row -> refs.containsKey(row.ideaId()))
                .map(row -> {
                    IdeaRef idea = refs.get(row.ideaId());
                    return new TeamSummary(row.teamId(), row.ideaId(), idea.title(), idea.status(), row.roleTitle(),
                            row.teamRole(), store.activeMemberCount(row.teamId()), row.joinedAt());
                })
                .toList();
    }

    /** The team page; counts as activity for the viewer. Non-members get 404. */
    @Transactional
    public TeamDetail team(UUID teamId, UUID viewerId) {
        TeamMembership me = access.requireMember(teamId, viewerId);
        Instant now = clock.instant();
        store.touch(teamId, viewerId, now, ACTIVITY_RESOLUTION);
        IdeaRef idea = ideas.ref(me.ideaId());
        List<TeamStore.MemberRow> rows = store.activeMembers(teamId);
        Map<UUID, Member> people = users.members(rows.stream().map(TeamStore.MemberRow::userId).toList());
        List<TeamDetail.Member> members = rows.stream()
                .filter(row -> people.containsKey(row.userId()))
                .map(row -> {
                    Member person = people.get(row.userId());
                    Instant lastActive = row.userId().equals(viewerId) ? now : row.lastActiveAt();
                    return new TeamDetail.Member(person.id(), person.username(), person.displayName(),
                            person.avatarUrl(), row.roleTitle(), row.teamRole(), row.joinedAt(), lastActive,
                            lastActive.isBefore(now.minus(INACTIVE_AFTER)));
                })
                .toList();
        return new TeamDetail(teamId, idea.title(), idea.id(), idea.status(), members,
                new TeamDetail.Viewer(me.isOwner()));
    }

    /**
     * Leaves the team and frees the place in the role. The owner cannot leave their own idea's team.
     */
    @Transactional
    public void leave(UUID teamId, UUID userId) {
        TeamMembership me = access.requireMember(teamId, userId);
        if (me.isOwner()) {
            throw new ApiException(HttpStatus.CONFLICT, "Owners stay",
                    "You own this idea, so you cannot leave its team. Close the idea instead.", "owner_cannot_leave");
        }
        depart(teamId, userId);
    }

    /** The owner removes a member, which frees their place for someone new. */
    @Transactional
    public void remove(UUID teamId, UUID ownerId, UUID memberId) {
        access.requireOwner(teamId, ownerId);
        if (ownerId.equals(memberId)) {
            throw new ApiException(HttpStatus.CONFLICT, "Owners stay", "You cannot remove yourself.",
                    "owner_cannot_leave");
        }
        store.activeMember(teamId, memberId).orElseThrow(() -> new NotFoundException("Member not found."));
        depart(teamId, memberId);
    }

    /** Projects a member is on (public, for their profile), newest first; closed ideas are left out. */
    @Transactional(readOnly = true)
    public List<ProjectCredit> projectsOf(String username) {
        UUID userId = users.profile(username).id();
        List<TeamStore.MemberRow> rows = store.membershipsOf(userId);
        Map<UUID, IdeaRef> refs = ideas.refs(rows.stream().map(TeamStore.MemberRow::ideaId).toList());
        return rows.stream()
                .filter(row -> refs.containsKey(row.ideaId()))
                .filter(row -> refs.get(row.ideaId()).status() != com.collabze.idea.IdeaStatus.ABANDONED)
                .map(row -> {
                    IdeaRef idea = refs.get(row.ideaId());
                    return new ProjectCredit(idea.id(), idea.title(), idea.status(), row.roleTitle(), row.teamRole(),
                            row.joinedAt());
                })
                .sorted(Comparator.comparing(ProjectCredit::joinedAt).reversed())
                .toList();
    }

    private void depart(UUID teamId, UUID userId) {
        TeamStore.MemberRow row = store.activeMember(teamId, userId).orElseThrow(TeamAccessService::notFound);
        if (store.markLeft(teamId, userId, clock.instant()) && row.roleId() != null) {
            ideas.releasePlace(row.roleId());
        }
    }

    private static String truncate(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }
}
