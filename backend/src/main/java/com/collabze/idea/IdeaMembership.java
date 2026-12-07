package com.collabze.idea;

import java.util.UUID;

/**
 * Who belongs to an idea's team. Implemented by the team module, which depends on this one; the idea module only
 * asks, so the dependency points one way.
 */
public interface IdeaMembership {

    /** True if {@code userId} is a current (not departed) member of the idea's team, the owner included. */
    boolean isMember(UUID ideaId, UUID userId);
}
