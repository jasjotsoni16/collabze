package com.collabze.task;

import com.collabze.team.MemberDeparted;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Keeps the board in step with the team. */
@Component
class TaskListener {

    private final TaskService tasks;

    TaskListener(TaskService tasks) {
        this.tasks = tasks;
    }

    @ApplicationModuleListener
    void on(MemberDeparted event) {
        tasks.unassignDeparted(event.teamId(), event.userId());
    }
}
