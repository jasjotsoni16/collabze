package com.collabze.common;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/**
 * Lets {@code @ApplicationModuleListener} methods run on Spring Boot's task executor, so a request does not wait for
 * the notifications and activity entries its change causes.
 */
@Configuration(proxyBeanMethods = false)
@EnableAsync
class AsyncConfig {
}
