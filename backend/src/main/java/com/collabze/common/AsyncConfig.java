package com.collabze.common;

import org.springframework.boot.task.ThreadPoolTaskExecutorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Lets {@code @ApplicationModuleListener} methods run on a bounded pool, so a request does not wait for the
 * notifications and activity entries its change causes.
 * <p>
 * The executor is declared here because the STOMP broker registers executors of its own, and Spring Boot then backs
 * off from creating {@code applicationTaskExecutor}; without a bean named {@code taskExecutor}, {@code @Async} would
 * fall back to a new thread per event.
 */
@Configuration(proxyBeanMethods = false)
@EnableAsync
class AsyncConfig {

    /** Spring Boot's defaults ({@code spring.task.execution.*}): 8 core threads, named {@code task-}. */
    @Bean(name = {"taskExecutor", "applicationTaskExecutor"})
    ThreadPoolTaskExecutor taskExecutor(ThreadPoolTaskExecutorBuilder builder) {
        return builder.build();
    }
}
