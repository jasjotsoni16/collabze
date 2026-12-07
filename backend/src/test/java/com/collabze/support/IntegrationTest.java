package com.collabze.support;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/**
 * Full-application test against the real Postgres test database (Neon "test" branch locally,
 * a throwaway Neon branch in CI). There is no Docker, so no Testcontainers.
 * <p>
 * Every class using this annotation shares one cached Spring context, so the schema is cleaned and
 * migrated once per run, and tables are truncated after each test class. The server listens on a random port so
 * WebSocket tests can connect; everything else goes through MockMvc.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestDatabaseConfig.class, TestMailConfig.class})
@ExtendWith(TruncateTablesExtension.class)
public @interface IntegrationTest {
}
