package com.collabze.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/**
 * Several tabs refreshing the same cookie at the same moment: exactly one rotation must win, the others must
 * succeed without a new token (grace path), and none may be mistaken for token theft.
 */
@IntegrationTest
class RefreshRotationConcurrencyTests {

    private static final int TABS = 8;

    @Autowired
    RefreshTokenService refreshTokens;

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    JdbcClient jdbc;

    @Test
    void parallelRefreshesOfOneTokenProduceExactlyOneSuccessor() throws Exception {
        AuthTestClient client = new AuthTestClient(mvc, mailer);
        String token = client.registerAndVerify(AuthTestClient.newAccount()).refreshToken();

        CountDownLatch start = new CountDownLatch(1);
        List<Callable<RefreshTokenService.Rotation>> tabs = new ArrayList<>();
        for (int i = 0; i < TABS; i++) {
            tabs.add(() -> {
                start.await();
                return refreshTokens.rotate(token);
            });
        }
        List<Future<RefreshTokenService.Rotation>> results;
        try (ExecutorService pool = Executors.newFixedThreadPool(TABS)) {
            List<Future<RefreshTokenService.Rotation>> submitted = tabs.stream().map(pool::submit).toList();
            start.countDown();
            results = submitted;
            for (Future<RefreshTokenService.Rotation> result : results) {
                result.get();
            }
        }

        List<Optional<String>> successors = new ArrayList<>();
        for (Future<RefreshTokenService.Rotation> result : results) {
            successors.add(result.get().successor());
        }
        assertThat(successors.stream().filter(Optional::isPresent)).hasSize(1);

        UUIDFamily family = jdbc.sql("select family_id from refresh_tokens where token_hash = ?")
                .param(SecureTokens.hash(token)).query(UUIDFamily.class).single();
        Integer active = jdbc.sql("select count(*) from refresh_tokens where family_id = ? and revoked_at is null")
                .param(family.familyId()).query(Integer.class).single();
        assertThat(active).isEqualTo(1);
    }

    record UUIDFamily(java.util.UUID familyId) {
    }
}
