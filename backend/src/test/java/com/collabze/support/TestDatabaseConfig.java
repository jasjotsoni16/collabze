package com.collabze.support;

import java.net.URI;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

/**
 * Starts every test run from an empty schema: Flyway clean, then migrate.
 * <p>
 * Safety net: refuses to clean if the test datasource has the same host as {@code DB_URL} (the dev
 * database), so a copy-paste mistake in {@code .env} can never wipe development data.
 */
@TestConfiguration(proxyBeanMethods = false)
class TestDatabaseConfig {

    @Bean
    FlywayMigrationStrategy cleanThenMigrate(Environment environment) {
        String testUrl = environment.getRequiredProperty("spring.datasource.url");
        String devUrl = environment.getProperty("DB_URL");
        if (devUrl != null && !devUrl.isBlank() && host(devUrl).equalsIgnoreCase(host(testUrl))) {
            throw new IllegalStateException(
                    "Refusing to run Flyway clean: TEST_DB_URL points at the same host as DB_URL. "
                            + "Use the Neon 'test' branch for TEST_DB_URL.");
        }
        return flyway -> {
            flyway.clean();
            flyway.migrate();
        };
    }

    /** Host of a {@code jdbc:postgresql://host/db?params} URL. */
    private static String host(String jdbcUrl) {
        String host = URI.create(jdbcUrl.replaceFirst("^jdbc:", "")).getHost();
        if (host == null) {
            throw new IllegalStateException("Cannot read the host from the datasource URL");
        }
        return host;
    }
}
