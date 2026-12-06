package com.collabze.idea;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface IdeaRepository extends JpaRepository<Idea, UUID> {

    List<Idea> findByOwnerIdOrderByCreatedAtDesc(UUID ownerId);

    long countByOwnerIdAndStatusIn(UUID ownerId, Collection<IdeaStatus> statuses);
}
