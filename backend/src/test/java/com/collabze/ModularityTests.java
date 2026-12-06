package com.collabze;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/**
 * Enforces the modular-monolith rules: no dependency cycles between modules, and no module reaching into
 * another module's internal packages. Fails the build when a boundary is broken.
 */
class ModularityTests {

    @Test
    void moduleBoundariesAreRespected() {
        ApplicationModules.of(CollabzeApplication.class).verify();
    }
}
