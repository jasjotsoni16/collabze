package com.collabze.idea;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface IdeaRepository extends JpaRepository<Idea, UUID> {

    /** Takes one open place in a role; 0 rows when the role is already full (the check and write are one statement). */
    @Modifying(flushAutomatically = true)
    @Query(value = "update idea_roles set filled = filled + 1 where id = :roleId and filled < slots", nativeQuery = true)
    int claimPlace(@Param("roleId") UUID roleId);

    @Modifying(flushAutomatically = true)
    @Query(value = "update idea_roles set filled = filled - 1 where id = :roleId and filled > 0", nativeQuery = true)
    int releasePlace(@Param("roleId") UUID roleId);

    /** OPEN → TEAM_FORMING on the first acceptance; a no-op in any other status. */
    @Modifying(flushAutomatically = true)
    @Query(value = "update ideas set status = 'TEAM_FORMING' where id = :ideaId and status = 'OPEN'", nativeQuery = true)
    int markTeamForming(@Param("ideaId") UUID ideaId);

    List<Idea> findByOwnerIdOrderByCreatedAtDesc(UUID ownerId);

    long countByOwnerIdAndStatusIn(UUID ownerId, Collection<IdeaStatus> statuses);
}
