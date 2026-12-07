package com.collabze.application;

import com.collabze.application.ApplicationViews.Applicant;
import com.collabze.application.ApplicationViews.Inbox;
import com.collabze.application.ApplicationViews.Received;
import com.collabze.application.ApplicationViews.Sent;
import com.collabze.application.ApplicationViews.SkillMatch;
import com.collabze.common.error.ApiException;
import com.collabze.common.error.InvalidFieldException;
import com.collabze.common.error.NotFoundException;
import com.collabze.common.ratelimit.RateLimiter;
import com.collabze.idea.IdeaRef;
import com.collabze.idea.IdeaService;
import com.collabze.idea.IdeaStatus;
import com.collabze.idea.IdeaSummary;
import com.collabze.safety.SafetyService;
import com.collabze.team.TeamAccessService;
import com.collabze.team.TeamService;
import com.collabze.user.Profile;
import com.collabze.user.UserService;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Public API of the application module: apply, withdraw, accept and reject.
 * <p>
 * Accepting runs in one transaction (decision D11): claim the application (PENDING → ACCEPTED, conditional),
 * take a place in the role (conditional, fails when full), then join the team. If any step fails, all of it
 * rolls back, so a role never holds more people than it has places.
 */
@Service
public class ApplicationService {

    private final ApplicationRepository applications;
    private final IdeaService ideas;
    private final TeamService teams;
    private final TeamAccessService teamAccess;
    private final UserService users;
    private final SafetyService safety;
    private final RateLimiter rateLimiter;
    private final ApplicationProperties properties;
    private final Clock clock;
    private final ApplicationEventPublisher events;

    ApplicationService(ApplicationRepository applications, IdeaService ideas, TeamService teams,
            TeamAccessService teamAccess, UserService users, SafetyService safety, RateLimiter rateLimiter,
            ApplicationProperties properties, Clock clock, ApplicationEventPublisher events) {
        this.applications = applications;
        this.ideas = ideas;
        this.teams = teams;
        this.teamAccess = teamAccess;
        this.users = users;
        this.safety = safety;
        this.rateLimiter = rateLimiter;
        this.properties = properties;
        this.clock = clock;
        this.events = events;
    }

    @Transactional
    public Sent apply(UUID applicantId, UUID ideaId, UUID roleId, String message) {
        rateLimiter.check("application-submit", applicantId.toString(), properties.submitLimit());
        IdeaRef idea = ideas.ref(ideaId);
        if (idea.ownerId().equals(applicantId)) {
            throw conflict("Your own idea", "You cannot apply to your own idea.", "own_idea");
        }
        requireRecruiting(idea);
        if (safety.blockedEitherWay(applicantId, idea.ownerId())) {
            // Neutral wording: a block is never revealed to the person blocked.
            throw conflict("Not available", "You can't apply to this idea.", "blocked");
        }
        IdeaRef.Role role = idea.role(roleId)
                .orElseThrow(() -> new InvalidFieldException("roleId", "This role is no longer part of the idea."));
        if (!role.hasOpenPlace()) {
            throw roleFull(role);
        }
        if (teamAccess.isMember(ideaId, applicantId)) {
            throw conflict("Already on the team", "You are already on this team.", "already_member");
        }
        if (applications.existsByRoleIdAndApplicantIdAndStatus(roleId, applicantId, ApplicationStatus.REJECTED)) {
            throw conflict("Already decided", "The owner already declined your application for this role.",
                    "already_rejected");
        }
        if (applications.existsByIdeaIdAndApplicantIdAndStatus(ideaId, applicantId, ApplicationStatus.PENDING)) {
            throw alreadyApplied();
        }
        try {
            RoleApplication saved = applications.saveAndFlush(
                    new RoleApplication(ideaId, roleId, applicantId, message.trim(), clock.instant()));
            events.publishEvent(new ApplicationSubmitted(saved.getId(), idea.id(), idea.title(), idea.ownerId(),
                    applicantId, role.title()));
            return sent(saved, idea, null);
        } catch (DataIntegrityViolationException raced) {
            throw alreadyApplied();  // a second request slipped past the check; the unique index caught it
        }
    }

    /** The applicant takes back a pending application. */
    @Transactional
    public Sent withdraw(UUID applicationId, UUID applicantId) {
        RoleApplication application = applications.findById(applicationId)
                .filter(found -> found.getApplicantId().equals(applicantId))
                .orElseThrow(ApplicationService::notFound);
        decideOrConflict(application, ApplicationStatus.WITHDRAWN);
        RoleApplication reloaded = applications.findById(applicationId).orElseThrow();
        return sent(reloaded, ideas.ref(reloaded.getIdeaId()), null);
    }

    /**
     * The owner accepts: the applicant takes a place in the role and joins the team.
     *
     * @throws ApiException {@code role_full} when the last place went to someone else first
     */
    @Transactional
    public Received accept(UUID applicationId, UUID ownerId) {
        RoleApplication application = ownedApplication(applicationId, ownerId);
        IdeaRef idea = ideas.ref(application.getIdeaId());
        requireRecruiting(idea);
        IdeaRef.Role role = idea.role(application.getRoleId()).orElseThrow(ApplicationService::notFound);
        decideOrConflict(application, ApplicationStatus.ACCEPTED);
        if (!ideas.claimPlace(idea.id(), role.id())) {
            throw roleFull(role);
        }
        UUID teamId = teams.join(idea, application.getApplicantId(), role.id(), role.title());
        events.publishEvent(new ApplicationDecided(applicationId, idea.id(), idea.title(), ownerId,
                application.getApplicantId(), role.title(), ApplicationStatus.ACCEPTED, teamId));
        return received(applications.findById(applicationId).orElseThrow(), idea);
    }

    @Transactional
    public Received reject(UUID applicationId, UUID ownerId) {
        RoleApplication application = ownedApplication(applicationId, ownerId);
        decideOrConflict(application, ApplicationStatus.REJECTED);
        IdeaRef idea = ideas.ref(application.getIdeaId());
        String roleTitle = idea.role(application.getRoleId()).map(IdeaRef.Role::title).orElse("");
        events.publishEvent(new ApplicationDecided(applicationId, idea.id(), idea.title(), ownerId,
                application.getApplicantId(), roleTitle, ApplicationStatus.REJECTED, null));
        return received(applications.findById(applicationId).orElseThrow(), idea);
    }

    /** Applications to an idea, for its owner only (anyone else gets 404). Pending first, oldest first. */
    @Transactional(readOnly = true)
    public List<Received> received(UUID ideaId, UUID ownerId) {
        IdeaRef idea = ideas.ref(ideaId);
        if (!idea.ownerId().equals(ownerId)) {
            throw notFound();
        }
        List<RoleApplication> all = applications.findByIdeaIdOrderByCreatedAtDesc(ideaId);
        // Waiting ones first, oldest first (first come, first seen); then decided ones, newest first.
        List<RoleApplication> pending = all.stream().filter(a -> a.getStatus() == ApplicationStatus.PENDING)
                .sorted(java.util.Comparator.comparing(RoleApplication::getCreatedAt)).toList();
        List<RoleApplication> decided = all.stream().filter(a -> a.getStatus() != ApplicationStatus.PENDING).toList();
        return java.util.stream.Stream.concat(pending.stream(), decided.stream())
                .map(application -> received(application, idea))
                .toList();
    }

    /** Everything I applied for, newest first. */
    @Transactional(readOnly = true)
    public List<Sent> sentBy(UUID applicantId) {
        List<RoleApplication> mine = applications.findByApplicantIdOrderByCreatedAtDesc(applicantId);
        Map<UUID, IdeaRef> refs = ideas.refs(mine.stream().map(RoleApplication::getIdeaId).collect(Collectors.toSet()));
        return mine.stream()
                .filter(application -> refs.containsKey(application.getIdeaId()))
                .map(application -> {
                    UUID teamId = application.getStatus() == ApplicationStatus.ACCEPTED
                            ? teams.teamIdForIdea(application.getIdeaId()).orElse(null) : null;
                    return sent(application, refs.get(application.getIdeaId()), teamId);
                })
                .toList();
    }

    /** My live ideas with applications waiting, for the dashboard. */
    @Transactional(readOnly = true)
    public List<Inbox> inbox(UUID ownerId) {
        List<IdeaSummary> owned = ideas.ownedBy(ownerId).stream().filter(idea -> idea.status().isActive()).toList();
        if (owned.isEmpty()) {
            return List.of();
        }
        Map<UUID, Long> pending = applications.countPending(owned.stream().map(IdeaSummary::id).toList()).stream()
                .collect(Collectors.toMap(ApplicationRepository.PendingCount::getIdeaId,
                        ApplicationRepository.PendingCount::getPending));
        return owned.stream()
                .filter(idea -> pending.getOrDefault(idea.id(), 0L) > 0)
                .map(idea -> new Inbox(idea.id(), idea.title(), pending.get(idea.id())))
                .toList();
    }

    private RoleApplication ownedApplication(UUID applicationId, UUID ownerId) {
        RoleApplication application = applications.findById(applicationId).orElseThrow(ApplicationService::notFound);
        if (!ideas.ref(application.getIdeaId()).ownerId().equals(ownerId)) {
            throw notFound();  // private to the owner: do not reveal that it exists
        }
        return application;
    }

    private void decideOrConflict(RoleApplication application, ApplicationStatus decision) {
        if (applications.decide(application.getId(), decision.name(), clock.instant()) != 1) {
            throw conflict("Already decided", "This application is no longer pending.", "not_pending");
        }
    }

    private static void requireRecruiting(IdeaRef idea) {
        if (!IdeaStatus.RECRUITING.contains(idea.status())) {
            throw conflict("Not recruiting", "This idea is not looking for people right now.", "not_recruiting");
        }
    }

    private Sent sent(RoleApplication application, IdeaRef idea, UUID teamId) {
        return new Sent(application.getId(), idea.id(), idea.title(), idea.status(), application.getRoleId(),
                ApplicationViews.roleTitle(idea, application.getRoleId()), application.getMessage(),
                application.getStatus(), application.getCreatedAt(), application.getDecidedAt(), teamId);
    }

    private Received received(RoleApplication application, IdeaRef idea) {
        Profile person = users.profile(application.getApplicantId());
        Set<UUID> roleSkills = idea.role(application.getRoleId()).map(IdeaRef.Role::skillIds).orElse(Set.of());
        List<SkillMatch> skills = person.skills().stream()
                .map(skill -> new SkillMatch(skill.id(), skill.name(), skill.level().name()))
                .toList();
        List<UUID> matching = person.skills().stream().map(Profile.ProfileSkill::id).filter(roleSkills::contains)
                .toList();
        Applicant applicant = new Applicant(person.id(), person.username(), person.displayName(), person.avatarUrl(),
                person.timezone(), person.hoursPerWeek(), skills, matching);
        return new Received(application.getId(), application.getRoleId(),
                ApplicationViews.roleTitle(idea, application.getRoleId()), applicant, application.getMessage(),
                application.getStatus(), application.getCreatedAt(), application.getDecidedAt());
    }

    private static ApiException roleFull(IdeaRef.Role role) {
        return conflict("Role filled", "Every place in \"" + role.title() + "\" is taken.", "role_full");
    }

    private static ApiException alreadyApplied() {
        return conflict("Already applied",
                "You already have a pending application to this idea. Withdraw it to apply for another role.",
                "already_applied");
    }

    private static ApiException conflict(String title, String detail, String code) {
        return new ApiException(HttpStatus.CONFLICT, title, detail, code);
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Application not found.");
    }
}
