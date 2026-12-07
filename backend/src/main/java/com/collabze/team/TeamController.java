package com.collabze.team;

import com.collabze.common.web.CurrentUserId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class TeamController {

    private final TeamService teams;

    TeamController(TeamService teams) {
        this.teams = teams;
    }

    @GetMapping("/me/teams")
    List<TeamSummary> mine(@CurrentUserId UUID userId) {
        return teams.myTeams(userId);
    }

    /** Members only; anyone else gets 404. */
    @GetMapping("/teams/{id}")
    TeamDetail team(@PathVariable UUID id, @CurrentUserId UUID userId) {
        return teams.team(id, userId);
    }

    @PostMapping("/teams/{id}/leave")
    ResponseEntity<Void> leave(@PathVariable UUID id, @CurrentUserId UUID userId) {
        teams.leave(id, userId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/teams/{id}/members/{memberId}")
    ResponseEntity<Void> remove(@PathVariable UUID id, @PathVariable UUID memberId, @CurrentUserId UUID userId) {
        teams.remove(id, userId, memberId);
        return ResponseEntity.noContent().build();
    }

    /** The owner hands the idea and team to another member; returns the team as the former owner now sees it. */
    @PostMapping("/teams/{id}/owner")
    TeamDetail transfer(@PathVariable UUID id, @Valid @RequestBody TransferRequest request,
            @CurrentUserId UUID userId) {
        teams.transferOwnership(id, userId, request.memberId());
        return teams.team(id, userId);
    }

    record TransferRequest(@NotNull(message = "Choose the new owner.") UUID memberId) {
    }

    /** Public: the projects on someone's profile. */
    @GetMapping("/users/{username}/projects")
    List<ProjectCredit> projects(@PathVariable String username) {
        return teams.projectsOf(username);
    }
}
