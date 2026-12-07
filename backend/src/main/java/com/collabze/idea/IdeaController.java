package com.collabze.idea;

import com.collabze.common.error.InvalidFieldException;
import com.collabze.common.web.CurrentUserId;
import com.collabze.skill.SkillService;
import com.collabze.skill.SkillView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class IdeaController {

    private final IdeaService ideaService;
    private final SkillService skillService;

    IdeaController(IdeaService ideaService, SkillService skillService) {
        this.ideaService = ideaService;
        this.skillService = skillService;
    }

    /**
     * Explore: recruiting ideas, newest first (best match first when searching). Public.
     *
     * @param skill skill slugs, e.g. {@code ?skill=react&skill=figma}; matches ideas needing any of them
     */
    @GetMapping("/ideas")
    IdeaPage search(
            @RequestParam(required = false) @Size(max = 200, message = "Use a shorter search.") String q,
            @RequestParam(required = false) List<String> skill,
            @RequestParam(required = false) IdeaStage stage,
            @RequestParam(required = false) @Min(1) @Max(40) Integer maxHours,
            @RequestParam(required = false) @Min(1) @Max(52) Integer maxWeeks,
            @RequestParam(defaultValue = "0") @Min(0) @Max(500) int page,
            @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size) {
        List<UUID> skillIds = List.of();
        if (skill != null && !skill.isEmpty()) {
            skillIds = skillService.findBySlugs(skill).stream().map(SkillView::id).toList();
            if (skillIds.isEmpty()) {
                return new IdeaPage(List.of(), page, size, 0, 0);  // only unknown skills: nothing can match
            }
        }
        return ideaService.search(new IdeaQuery(q, skillIds, stage, maxHours, maxWeeks, page, size));
    }

    /** Public; the members-only details are included only for members. */
    @GetMapping("/ideas/{id}")
    IdeaDetail detail(@PathVariable UUID id, @CurrentUserId(required = false) UUID viewerId) {
        return ideaService.detail(id, viewerId);
    }

    @PostMapping("/ideas")
    ResponseEntity<IdeaDetail> create(@CurrentUserId UUID userId, @Valid @RequestBody IdeaRequest request) {
        IdeaDetail created = ideaService.create(userId, request.toDraft());
        return ResponseEntity.created(URI.create("/api/v1/ideas/" + created.id())).body(created);
    }

    @PutMapping("/ideas/{id}")
    IdeaDetail update(@PathVariable UUID id, @CurrentUserId UUID userId, @Valid @RequestBody IdeaRequest request) {
        if (request.version() == null) {
            throw new InvalidFieldException("version", "Send the version you edited.");
        }
        return ideaService.update(id, userId, request.version(), request.toDraft());
    }

    @PostMapping("/ideas/{id}/close")
    IdeaDetail close(@PathVariable UUID id, @CurrentUserId UUID userId) {
        return ideaService.close(id, userId);
    }

    @PostMapping("/ideas/{id}/reopen")
    IdeaDetail reopen(@PathVariable UUID id, @CurrentUserId UUID userId) {
        return ideaService.reopen(id, userId);
    }

    /** Owner moves a live idea between recruiting, building and shipped. */
    @PostMapping("/ideas/{id}/status")
    IdeaDetail changeStatus(@PathVariable UUID id, @CurrentUserId UUID userId,
            @Valid @RequestBody StatusRequest request) {
        return ideaService.changeStatus(id, userId, request.status());
    }

    record StatusRequest(@NotNull(message = "Choose a status.") IdeaStatus status) {
    }

    @GetMapping("/me/ideas")
    List<IdeaSummary> mine(@CurrentUserId UUID userId) {
        return ideaService.ownedBy(userId);
    }

    /** Body of create and update. {@code version} is required on update only. */
    record IdeaRequest(
            @NotBlank(message = "Give your idea a title.")
            @Size(min = 5, max = 100, message = "Use 5 to 100 characters.") String title,
            @NotBlank(message = "Write a short pitch.")
            @Size(min = 20, max = 300, message = "Use 20 to 300 characters.") String summary,
            @Size(max = 5000, message = "Keep the details under 5,000 characters.") String details,
            @NotNull(message = "Choose a stage.") IdeaStage stage,
            @NotBlank(message = "Say what you will do on the team.")
            @Size(max = 60, message = "Use at most 60 characters.") String ownerRole,
            @NotNull @Size(min = 1, max = 5, message = "Pick 1 to 5 skills you bring.")
            List<@NotNull UUID> ownerSkillIds,
            @NotNull @Size(min = 1, max = 6, message = "Add 1 to 6 roles.")
            List<@Valid @NotNull RoleRequest> roles,
            @NotNull @Size(max = 12, message = "Pick at most 12 technologies.")
            List<@NotNull UUID> stackSkillIds,
            @NotNull(message = "Choose the hours per week.")
            @Min(value = 1, message = "At least 1 hour per week.")
            @Max(value = 40, message = "At most 40 hours per week.") Integer hoursPerWeek,
            @NotNull(message = "Choose how many weeks.")
            @Min(value = 1, message = "At least 1 week.")
            @Max(value = 52, message = "At most 52 weeks.") Integer durationWeeks,
            @Min(-12) @Max(14) Integer timezoneFrom,
            @Min(-12) @Max(14) Integer timezoneTo,
            Long version) {

        /** Reported on field {@code timezoneWindow}. */
        @AssertTrue(message = "Choose both ends of the time zone window, the first no later than the second.")
        boolean isTimezoneWindow() {
            if (timezoneFrom == null || timezoneTo == null) {
                return timezoneFrom == null && timezoneTo == null;
            }
            return timezoneFrom <= timezoneTo;
        }

        IdeaDraft toDraft() {
            return new IdeaDraft(title, summary, details, stage, ownerRole, ownerSkillIds,
                    roles.stream().map(RoleRequest::toDraft).toList(), stackSkillIds, hoursPerWeek, durationWeeks,
                    timezoneFrom, timezoneTo);
        }
    }

    record RoleRequest(
            UUID id,
            @NotBlank(message = "Name the role.") @Size(min = 2, max = 60, message = "Use 2 to 60 characters.")
            String title,
            @Size(max = 300, message = "Keep it under 300 characters.") String description,
            @NotNull(message = "How many people?")
            @Min(value = 1, message = "At least 1 place.") @Max(value = 10, message = "At most 10 places.")
            Integer slots,
            @NotNull @Size(min = 1, max = 8, message = "Pick 1 to 8 skills for this role.")
            List<@NotNull UUID> skillIds) {

        IdeaDraft.RoleDraft toDraft() {
            return new IdeaDraft.RoleDraft(id, title, description, slots, skillIds);
        }
    }
}
