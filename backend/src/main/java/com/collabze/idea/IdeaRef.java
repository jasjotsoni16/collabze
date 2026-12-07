package com.collabze.idea;

import java.util.List;
import java.util.Set;
import java.util.UUID;

/** What other modules need to know about an idea to run applications and teams. */
public record IdeaRef(UUID id, UUID ownerId, String title, IdeaStatus status, String ownerRole, List<Role> roles) {

    public record Role(UUID id, String title, int slots, int filled, Set<UUID> skillIds) {

        public boolean hasOpenPlace() {
            return filled < slots;
        }
    }

    public java.util.Optional<Role> role(UUID roleId) {
        return roles.stream().filter(role -> role.id().equals(roleId)).findFirst();
    }
}
