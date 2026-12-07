package com.collabze.activity;

import com.collabze.idea.IdeaStatusChanged;
import com.collabze.team.MemberDeparted;
import com.collabze.team.MemberJoined;
import com.collabze.team.OwnershipTransferred;
import com.collabze.team.TeamService;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Writes team events to the activity log; module listeners run after commit, asynchronously, and are retried. */
@Component
class ActivityListener {

    private final ActivityService activity;
    private final TeamService teams;

    ActivityListener(ActivityService activity, TeamService teams) {
        this.activity = activity;
        this.teams = teams;
    }

    @ApplicationModuleListener
    void on(MemberJoined event) {
        activity.record(event.teamId(), event.userId(), ActivityType.MEMBER_JOINED,
                payload("roleTitle", event.roleTitle()));
    }

    @ApplicationModuleListener
    void on(MemberDeparted event) {
        if (event.removed()) {
            activity.record(event.teamId(), event.removedBy(), ActivityType.MEMBER_REMOVED,
                    payload("roleTitle", event.roleTitle(), "subjectId", event.userId()));
        } else {
            activity.record(event.teamId(), event.userId(), ActivityType.MEMBER_LEFT,
                    payload("roleTitle", event.roleTitle()));
        }
    }

    @ApplicationModuleListener
    void on(OwnershipTransferred event) {
        activity.record(event.teamId(), event.fromUserId(), ActivityType.OWNERSHIP_TRANSFERRED,
                payload("subjectId", event.toUserId()));
    }

    @ApplicationModuleListener
    void on(IdeaStatusChanged event) {
        teams.teamIdForIdea(event.ideaId()).ifPresent(teamId -> activity.record(teamId, event.ownerId(),
                ActivityType.STATUS_CHANGED, payload("from", event.from().name(), "to", event.to().name())));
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
