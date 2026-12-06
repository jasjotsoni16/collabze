package com.collabze.support;

import java.util.List;
import org.junit.jupiter.api.extension.AfterAllCallback;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.junit.jupiter.SpringExtension;

/**
 * Empties every application table after each integration test class, so classes cannot leak data into
 * each other. Cheaper than re-running migrations, which matters against a remote database.
 * <p>
 * Reference data seeded by migrations (the skill list) is kept.
 */
class TruncateTablesExtension implements AfterAllCallback {

    @Override
    public void afterAll(ExtensionContext context) {
        JdbcClient jdbc = SpringExtension.getApplicationContext(context).getBean(JdbcClient.class);
        List<String> tables = jdbc.sql("""
                        SELECT quote_ident(tablename)
                        FROM pg_tables
                        WHERE schemaname = current_schema()
                          AND tablename NOT IN ('flyway_schema_history', 'skills')
                        """)
                .query(String.class)
                .list();
        if (!tables.isEmpty()) {
            jdbc.sql("TRUNCATE TABLE " + String.join(", ", tables) + " RESTART IDENTITY CASCADE").update();
        }
    }
}
