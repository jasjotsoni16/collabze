package com.collabze.common.mail;

import java.time.Duration;
import java.util.Arrays;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/** Picks the {@link Mailer}: Brevo when an API key is configured, otherwise the console logger (never in prod). */
@Configuration(proxyBeanMethods = false)
class MailConfig {

    @Bean
    Mailer mailer(MailProperties properties, Environment environment) {
        if (properties.brevoEnabled()) {
            if (properties.from() == null || properties.from().isBlank()) {
                throw new IllegalStateException("MAIL_FROM must be set when BREVO_API_KEY is set");
            }
            SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
            requestFactory.setConnectTimeout(Duration.ofSeconds(5));
            requestFactory.setReadTimeout(Duration.ofSeconds(10));
            return new BrevoMailer(RestClient.builder().requestFactory(requestFactory), properties);
        }
        if (Arrays.asList(environment.getActiveProfiles()).contains("prod")) {
            throw new IllegalStateException("BREVO_API_KEY must be set in production; emails would otherwise be logged");
        }
        return new LoggingMailer();
    }
}
