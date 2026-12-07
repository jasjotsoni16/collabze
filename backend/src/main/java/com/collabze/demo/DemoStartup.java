package com.collabze.demo;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Seeds the demo once the app is up, when {@code app.demo.enabled}. A failure is logged, never fatal. */
@Component
class DemoStartup {

    private static final Logger log = LoggerFactory.getLogger(DemoStartup.class);

    private final DemoProperties properties;
    private final DemoSeeder seeder;

    DemoStartup(DemoProperties properties, DemoSeeder seeder) {
        this.properties = properties;
        this.seeder = seeder;
    }

    @EventListener(ApplicationReadyEvent.class)
    void seedDemo() {
        if (!properties.enabled()) {
            return;
        }
        try {
            if (seeder.seed()) {
                log.info("Seeded the demo account and sample data");
            }
        } catch (RuntimeException ex) {
            // For example a sample username already taken by a real member: the app still starts, without a demo.
            log.warn("Could not seed the demo data: {}", ex.getMessage());
        }
    }
}
