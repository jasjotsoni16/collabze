package com.collabze.task;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface TaskRepository extends JpaRepository<Task, UUID> {

    /** The whole board in rank order; the client groups by status. */
    List<Task> findByTeamIdOrderByPositionAsc(UUID teamId);

    Optional<Task> findByIdAndTeamId(UUID id, UUID teamId);

    /** The last card of a column, to append below it. */
    Optional<Task> findFirstByTeamIdAndStatusOrderByPositionDesc(UUID teamId, TaskStatus status);

    List<Task> findByTeamIdAndAssigneeId(UUID teamId, UUID assigneeId);

    long countByTeamId(UUID teamId);
}
