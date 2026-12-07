package com.collabze.notification;

import com.collabze.application.ApplicationDecided;
import com.collabze.application.ApplicationSubmitted;
import com.collabze.idea.IdeaStatus;
import com.collabze.idea.IdeaStatusChanged;
import com.collabze.task.TaskAssigned;
import com.collabze.team.MemberDeparted;
import com.collabze.team.MemberJoined;
import com.collabze.team.OwnershipTransferred;
import com.collabze.team.TeamService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/**
 * Turns domain events into notifications. Module listeners run after the change commits, asynchronously, in a
 * transaction of their own; the event is stored with the change (Event Publication Registry) and retried on restart
 * if a listener fails, so a rolled-back change notifies no one and a committed one is not lost.
 */
@Component
class NotificationListener {

    private final NotificationService notifications;
    private final TeamService teams;

    NotificationListener(NotificationService notifications, TeamService teams) {
        this.notifications = notifications;
        this.teams = teams;
    }

    @ApplicationModuleListener
    void on(ApplicationSubmitted event) {
        notifications.send(List.of(event.ownerId()), event.applicantId(), NotificationType.APPLICATION_RECEIVED,
                payload("applicationId", event.applicationId(), "ideaId", event.ideaId(),
                        "ideaTitle", event.ideaTitle(), "roleTitle", event.roleTitle()));
    }

    @ApplicationModuleListener
    void on(ApplicationDecided event) {
        NotificationType type = event.accepted()
                ? NotificationType.APPLICATION_ACCEPTED : NotificationType.APPLICATION_DECLINED;
        notifications.send(List.of(event.applicantId()), event.ownerId(), type,
                payload("ideaId", event.ideaId(), "ideaTitle", event.ideaTitle(), "roleTitle", event.roleTitle(),
                        "teamId", event.teamId()));
    }

    @ApplicationModuleListener
    void on(MemberJoined event) {
        List<UUID> others = teams.activeMemberIds(event.teamId()).stream()
                .filter(id -> !id.equals(event.acceptedBy()))
                .toList();
        notifications.send(others, event.userId(), NotificationType.MEMBER_JOINED,
                payload("teamId", event.teamId(), "ideaId", event.ideaId(), "teamName", event.teamName(),
                        "roleTitle", event.roleTitle()));
    }

    @ApplicationModuleListener
    void on(MemberDeparted event) {
        Map<String, Object> payload = payload("teamId", event.teamId(), "ideaId", event.ideaId(),
                "teamName", event.teamName(), "roleTitle", event.roleTitle());
        if (event.removed()) {
            notifications.send(List.of(event.userId()), event.removedBy(), NotificationType.REMOVED_FROM_TEAM,
                    payload);
        } else {
            notifications.send(teams.activeMemberIds(event.teamId()), event.userId(), NotificationType.MEMBER_LEFT,
                    payload);
        }
    }

    @ApplicationModuleListener
    void on(OwnershipTransferred event) {
        notifications.send(List.of(event.toUserId()), event.fromUserId(), NotificationType.OWNERSHIP_RECEIVED,
                payload("teamId", event.teamId(), "ideaId", event.ideaId(), "teamName", event.teamName()));
    }

    @ApplicationModuleListener
    void on(IdeaStatusChanged event) {
        NotificationType type = event.to() == IdeaStatus.SHIPPED ? NotificationType.IDEA_SHIPPED
                : event.to() == IdeaStatus.ABANDONED ? NotificationType.IDEA_CLOSED : null;
        if (type == null) {
            return;  // recruiting moves are on the team's activity log, not worth a notification
        }
        teams.teamIdForIdea(event.ideaId()).ifPresent(teamId -> notifications.send(teams.activeMemberIds(teamId),
                event.ownerId(), type,
                payload("ideaId", event.ideaId(), "ideaTitle", event.title(), "teamId", teamId)));
    }

    /** Key/value pairs; null values are left out. */
    @ApplicationModuleListener
    void on(TaskAssigned event) {
        notifications.send(List.of(event.assigneeId()), event.assignedBy(), NotificationType.TASK_ASSIGNED,
                payload("teamId", event.teamId(), "teamName", event.teamName(), "taskId", event.taskId(),
                        "number", String.valueOf(event.number()), "title", event.title()));
    }

    private static Map<String, Object> payload(Object... pairs) {
        Map<String, Object> map = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            if (pairs[i + 1] != null) {
                map.put((String) pairs[i], pairs[i + 1] instanceof UUID id ? id.toString() : pairs[i + 1]);
            }
        }
        return map;
    }
}
