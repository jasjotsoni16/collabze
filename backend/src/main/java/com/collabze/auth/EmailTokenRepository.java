package com.collabze.auth;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface EmailTokenRepository extends JpaRepository<EmailToken, UUID> {

    Optional<EmailToken> findByTokenHash(String tokenHash);

    /** Requesting a new link invalidates older unused links of the same kind. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from EmailToken t where t.userId = :userId and t.purpose = :purpose and t.usedAt is null")
    int deleteUnused(UUID userId, EmailToken.Purpose purpose);

    /** Atomic single use: of two clicks racing on the same link, only one gets 1. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update EmailToken t set t.usedAt = :now where t.id = :id and t.usedAt is null")
    int markUsed(UUID id, Instant now);
}
