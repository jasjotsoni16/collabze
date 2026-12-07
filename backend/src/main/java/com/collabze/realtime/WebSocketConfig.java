package com.collabze.realtime;

import com.collabze.common.AppProperties;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * STOMP over a plain WebSocket at {@code /ws} with Spring's in-memory broker. Clients only listen: messages are sent
 * over REST (validation, rate limits and ProblemDetail errors in one place), stored, and broadcast after commit.
 * <ul>
 *   <li>{@code /topic/teams/{teamId}/chat} (and {@code /tasks} later): team members only, checked on SUBSCRIBE</li>
 *   <li>{@code /user/queue/notifications}: each user's own notifications</li>
 * </ul>
 */
@Configuration(proxyBeanMethods = false)
@EnableWebSocketMessageBroker
class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    /** Both sides send a heartbeat this often, so dead connections (sleeping laptops, proxies) are noticed. */
    private static final long HEARTBEAT_MS = 20_000;

    private final AppProperties app;
    private final StompAuthInterceptor auth;
    private final TaskScheduler heartbeats;

    /** The broker's own scheduler, injected lazily because it is created by this configuration. */
    WebSocketConfig(AppProperties app, StompAuthInterceptor auth,
            @Lazy @Qualifier("messageBrokerTaskScheduler") TaskScheduler heartbeats) {
        this.app = app;
        this.auth = auth;
        this.heartbeats = heartbeats;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins(app.frontendBase());
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue")
                .setHeartbeatValue(new long[] {HEARTBEAT_MS, HEARTBEAT_MS})
                .setTaskScheduler(heartbeats);
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(auth);
    }
}
