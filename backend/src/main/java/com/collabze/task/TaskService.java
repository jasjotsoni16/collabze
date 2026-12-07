package com.collabze.task;

import com.collabze.common.error.ApiException;
import com.collabze.common.error.InvalidFieldException;
import com.collabze.common.error.NotFoundException;
import com.collabze.realtime.RealtimePublisher;
import com.collabze.team.TeamAccessService;
import com.collabze.team.TeamMembership;
import com.collabze.team.TeamService;
import com.collabze.user.UserService;
import com.collabze.user.UserService.Member;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Stream;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * A team's task board: members only (404 for anyone else). Every change checks the version the member saw
 * (409 {@code stale_version} if someone saved first), is broadcast on the team's tasks topic after commit, and
 * publishes an event for notifications and the activity log.
 */
@Service
public class TaskService {

    /** A board this big is no longer "simple"; it also bounds the list the board loads at once. */
    static final int MAX_TASKS_PER_TEAM = 500;

    private final TaskRepository tasks;
    private final TeamAccessService access;
    private final TeamService teams;
    private final UserService users;
    private final RealtimePublisher realtime;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    TaskService(TaskRepository tasks, TeamAccessService access, TeamService teams, UserService users,
            RealtimePublisher realtime, ApplicationEventPublisher events, Clock clock) {
        this.tasks = tasks;
        this.access = access;
        this.teams = teams;
        this.users = users;
        this.realtime = realtime;
        this.events = events;
        this.clock = clock;
    }

    /** The whole board in rank order. */
    @Transactional(readOnly = true)
    public List<TaskView> board(UUID teamId, UUID viewerId) {
        access.requireMember(teamId, viewerId);
        List<Task> board = tasks.findByTeamIdOrderByPositionAsc(teamId);
        Map<UUID, Member> people = users.members(board.stream()
                .flatMap(task -> Stream.of(task.getAssigneeId(), task.getCreatedBy()))
                .filter(Objects::nonNull).distinct().toList());
        return board.stream().map(task -> view(task, people)).toList();
    }

    /** Adds a card at the bottom of its column with the team's next number. */
    @Transactional
    public TaskView create(UUID teamId, UUID userId, TaskDraft draft, TaskStatus status) {
        access.requireMember(teamId, userId);
        requireAssignable(teamId, draft);
        if (tasks.countByTeamId(teamId) >= MAX_TASKS_PER_TEAM) {
            throw new ApiException(HttpStatus.CONFLICT, "Board is full",
                    "A team can keep up to " + MAX_TASKS_PER_TEAM + " tasks. Delete finished ones to add more.",
                    "too_many_tasks");
        }
        TaskStatus column = status == null ? TaskStatus.TODO : status;
        Instant now = clock.instant();
        // Locks the team row until commit, so parallel creations get consecutive numbers (never MAX() + 1).
        int number = teams.nextTaskNumber(teamId);
        Task task = tasks.save(new Task(teamId, number, draft, column, bottomOf(teamId, column), userId, now));
        teams.recordActivity(teamId, userId);
        events.publishEvent(new TaskCreated(teamId, task.getId(), number, task.getTitle(), task.getAssigneeId(),
                userId, now));
        if (task.getAssigneeId() != null) {
            events.publishEvent(new TaskAssigned(teamId, teams.name(teamId), task.getId(), number, task.getTitle(),
                    task.getAssigneeId(), userId, true, now));
        }
        return broadcast(task, TaskView.Event::created);
    }

    /**
     * Saves an edit made from {@code version}. A new {@code status} moves the card to the bottom of that column.
     */
    @Transactional
    public TaskView update(UUID teamId, UUID taskId, UUID userId, long version, TaskDraft draft, TaskStatus status) {
        access.requireMember(teamId, userId);
        Task task = find(teamId, taskId);
        requireVersion(task, version);
        requireAssignable(teamId, draft);
        UUID previousAssignee = task.getAssigneeId();
        boolean changesColumn = status != null && status != task.getStatus();
        // Query before changing the entity: a query would flush it early and bump the version twice.
        String position = changesColumn ? bottomOf(teamId, status) : null;
        Instant now = clock.instant();
        task.apply(draft, now);
        if (changesColumn) {
            changeColumn(task, status, position, userId, now);
        }
        if (task.getAssigneeId() != null && !task.getAssigneeId().equals(previousAssignee)) {
            events.publishEvent(new TaskAssigned(teamId, teams.name(teamId), task.getId(), task.getNumber(),
                    task.getTitle(), task.getAssigneeId(), userId, false, now));
        }
        teams.recordActivity(teamId, userId);
        return broadcast(tasks.saveAndFlush(task), TaskView.Event::updated);
    }

    /**
     * Drops a card into {@code status} between two neighbours (either may be null: top or bottom of the column).
     * Only this card's row changes.
     */
    @Transactional
    public TaskView move(UUID teamId, UUID taskId, UUID userId, long version, TaskStatus status, UUID previousId,
            UUID nextId) {
        access.requireMember(teamId, userId);
        Task task = find(teamId, taskId);
        requireVersion(task, version);
        String above = neighbour(teamId, previousId, taskId, status);
        String below = neighbour(teamId, nextId, taskId, status);
        String position = above == null && below == null ? bottomOf(teamId, status, taskId) : Rank.between(above, below);
        Instant now = clock.instant();
        if (status != task.getStatus()) {
            changeColumn(task, status, position, userId, now);
        } else {
            task.moveTo(status, position, now);
        }
        teams.recordActivity(teamId, userId);
        return broadcast(tasks.saveAndFlush(task), TaskView.Event::updated);
    }

    /** The card's creator or the team's owner removes it. */
    @Transactional
    public void delete(UUID teamId, UUID taskId, UUID userId) {
        TeamMembership me = access.requireMember(teamId, userId);
        Task task = find(teamId, taskId);
        if (!me.isOwner() && !userId.equals(task.getCreatedBy())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not your task",
                    "Only the person who added a task, or the team's owner, can delete it.", "not_task_creator");
        }
        tasks.delete(task);
        teams.recordActivity(teamId, userId);
        events.publishEvent(new TaskDeleted(teamId, task.getNumber(), task.getTitle(), userId, clock.instant()));
        realtime.toTeam(teamId, "tasks", TaskView.Event.deleted(taskId));
    }

    /** Someone left or was removed: their cards go back to "unassigned" so nothing looks owned by a ghost. */
    @Transactional
    void unassignDeparted(UUID teamId, UUID userId) {
        Instant now = clock.instant();
        for (Task task : tasks.findByTeamIdAndAssigneeId(teamId, userId)) {
            task.unassign(now);
            broadcast(tasks.saveAndFlush(task), TaskView.Event::updated);
        }
    }

    private void changeColumn(Task task, TaskStatus status, String position, UUID userId, Instant now) {
        TaskStatus from = task.getStatus();
        task.moveTo(status, position, now);
        events.publishEvent(new TaskStatusChanged(task.getTeamId(), task.getId(), task.getNumber(), task.getTitle(),
                from, status, userId, now));
    }

    private Task find(UUID teamId, UUID taskId) {
        return tasks.findByIdAndTeamId(taskId, teamId).orElseThrow(() -> new NotFoundException("Task not found."));
    }

    private static void requireVersion(Task task, long version) {
        if (task.getVersion() != version) {
            throw new ApiException(HttpStatus.CONFLICT, "Task changed",
                    "Someone changed #" + task.getNumber() + " since you opened it. The board now shows the latest.",
                    "stale_version");
        }
    }

    private void requireAssignable(UUID teamId, TaskDraft draft) {
        if (draft.assigneeId() != null && !access.isActiveMember(teamId, draft.assigneeId())) {
            throw new InvalidFieldException("assigneeId", "Pick someone on the team.");
        }
    }

    /** A neighbour's rank, if it is still in that column (it may have moved meanwhile: then it is ignored). */
    private String neighbour(UUID teamId, UUID neighbourId, UUID movingId, TaskStatus status) {
        if (neighbourId == null || neighbourId.equals(movingId)) {
            return null;
        }
        return tasks.findByIdAndTeamId(neighbourId, teamId)
                .filter(task -> task.getStatus() == status)
                .map(Task::getPosition)
                .orElse(null);
    }

    private String bottomOf(UUID teamId, TaskStatus status) {
        return bottomOf(teamId, status, null);
    }

    private String bottomOf(UUID teamId, TaskStatus status, UUID except) {
        String last = tasks.findFirstByTeamIdAndStatusOrderByPositionDesc(teamId, status)
                .filter(task -> !task.getId().equals(except))
                .map(Task::getPosition)
                .orElse(null);
        return Rank.between(last, null);
    }

    private TaskView broadcast(Task task, Function<TaskView, TaskView.Event> event) {
        TaskView view = view(task, users.members(Stream.of(task.getAssigneeId(), task.getCreatedBy())
                .filter(Objects::nonNull).distinct().toList()));
        realtime.toTeam(task.getTeamId(), "tasks", event.apply(view));
        return view;
    }

    private static TaskView view(Task task, Map<UUID, Member> people) {
        return new TaskView(task.getId(), task.getTeamId(), task.getNumber(), task.getTitle(), task.getDescription(),
                task.getStatus(), person(people, task.getAssigneeId()), person(people, task.getCreatedBy()),
                task.getPosition(), task.getDueDate(), task.getVersion(), task.getCreatedAt(), task.getUpdatedAt());
    }

    private static TaskView.Person person(Map<UUID, Member> people, UUID id) {
        Member member = id == null ? null : people.get(id);
        return member == null ? null
                : new TaskView.Person(member.id(), member.username(), member.displayName(), member.avatarUrl());
    }
}
