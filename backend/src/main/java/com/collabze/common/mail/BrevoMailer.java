package com.collabze.common.mail;

import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Sends through Brevo's transactional email HTTP API.
 * <p>
 * HTTPS instead of SMTP because Railway blocks outbound SMTP on its free and hobby plans, and Brevo's free plan
 * lets us send from a single verified address without owning a domain.
 */
class BrevoMailer implements Mailer {

    private static final String ENDPOINT = "https://api.brevo.com/v3/smtp/email";

    private final RestClient client;
    private final MailProperties properties;

    BrevoMailer(RestClient.Builder builder, MailProperties properties) {
        this.client = builder
                .defaultHeader("api-key", properties.brevoApiKey())
                .build();
        this.properties = properties;
    }

    @Override
    public void send(OutgoingEmail email) {
        Map<String, Object> body = Map.of(
                "sender", Map.of("email", properties.from(), "name", properties.fromName()),
                "to", List.of(Map.of("email", email.to())),
                "subject", email.subject(),
                "textContent", email.text(),
                "htmlContent", email.html());
        try {
            client.post()
                    .uri(ENDPOINT)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientException ex) {
            throw new MailDeliveryException("Brevo rejected or did not accept the email", ex);
        }
    }
}
