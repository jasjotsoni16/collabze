package com.collabze.application;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface ApplicationRepository extends JpaRepository<RoleApplication, UUID> {

    /**
     * Moves a PENDING application to its decision. The row count says who won when two requests decide the same
     * application at once: exactly one gets 1.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            update applications set status = :status, decided_at = :now
            where id = :id and status = 'PENDING'""", nativeQuery = true)
    int decide(@Param("id") UUID id, @Param("status") String status, @Param("now") Instant now);

    List<RoleApplication> findByApplicantIdOrderByCreatedAtDesc(UUID applicantId);

    List<RoleApplication> findByIdeaIdOrderByCreatedAtDesc(UUID ideaId);

    boolean existsByIdeaIdAndApplicantIdAndStatus(UUID ideaId, UUID applicantId, ApplicationStatus status);

    boolean existsByRoleIdAndApplicantIdAndStatus(UUID roleId, UUID applicantId, ApplicationStatus status);

    @Query("""
            select a.ideaId as ideaId, count(a) as pending from RoleApplication a
            where a.ideaId in :ideaIds and a.status = com.collabze.application.ApplicationStatus.PENDING
            group by a.ideaId""")
    List<PendingCount> countPending(@Param("ideaIds") Collection<UUID> ideaIds);

    interface PendingCount {
        UUID getIdeaId();

        long getPending();
    }
}
