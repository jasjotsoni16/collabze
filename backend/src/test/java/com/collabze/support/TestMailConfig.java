package com.collabze.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** Replaces the console mailer with {@link RecordingMailer} in integration tests. */
@TestConfiguration(proxyBeanMethods = false)
class TestMailConfig {

    @Bean
    @Primary
    RecordingMailer recordingMailer() {
        return new RecordingMailer();
    }
}
