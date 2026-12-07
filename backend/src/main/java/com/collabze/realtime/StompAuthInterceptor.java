package com.collabze.realtime;

import com.collabze.team.TeamAccessService;
import java.security.Principal;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;

/**
 * Authorises every frame a client sends.
 * <ul>
 *   <li>CONNECT needs {@code Authorization: Bearer <access token>}; the user id becomes the session's principal.</li>
 *   <li>SUBSCRIBE is allowed to a team topic only for its current members, and to the user's own queue.</li>
 *   <li>SEND is refused: clients write over REST.</li>
 * </ul>
 * A refused frame becomes a STOMP ERROR, which closes the connection; the client reconnects with a fresh token.
 */
@Component
class StompAuthInterceptor implements ChannelInterceptor {

    private static final Pattern TEAM_TOPIC = Pattern.compile("^/topic/teams/([0-9a-fA-F-]{36})/(chat|tasks)$");
    private static final String NOTIFICATIONS = "/user/queue/notifications";

    private final JwtDecoder jwtDecoder;
    private final TeamAccessService teamAccess;

    StompAuthInterceptor(JwtDecoder jwtDecoder, TeamAccessService teamAccess) {
        this.jwtDecoder = jwtDecoder;
        this.teamAccess = teamAccess;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor stomp = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (stomp == null || stomp.getCommand() == null) {
            return message;  // heartbeats
        }
        switch (stomp.getCommand()) {
            case CONNECT -> stomp.setUser(authenticate(stomp));
            case SUBSCRIBE -> authorizeSubscription(stomp);
            case SEND -> throw new MessageDeliveryException("Send messages over the REST API.");
            default -> {
                // UNSUBSCRIBE, DISCONNECT, ACK: nothing to check
            }
        }
        return message;
    }

    private UserPrincipal authenticate(StompHeaderAccessor stomp) {
        String header = stomp.getFirstNativeHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            throw new MessageDeliveryException("Sign in first.");
        }
        try {
            return new UserPrincipal(UUID.fromString(jwtDecoder.decode(header.substring(7)).getSubject()));
        } catch (JwtException | IllegalArgumentException invalid) {
            throw new MessageDeliveryException("Your session has expired. Sign in again.");
        }
    }

    private void authorizeSubscription(StompHeaderAccessor stomp) {
        UserPrincipal user = stomp.getUser() instanceof UserPrincipal principal ? principal : null;
        String destination = stomp.getDestination();
        if (user == null || destination == null) {
            throw new MessageDeliveryException("Not allowed.");
        }
        if (destination.equals(NOTIFICATIONS)) {
            return;
        }
        Matcher team = TEAM_TOPIC.matcher(destination);
        if (team.matches() && teamAccess.isActiveMember(UUID.fromString(team.group(1)), user.id())) {
            return;
        }
        throw new MessageDeliveryException("Not allowed.");
    }

    /** The session's user; its name is the user id, which is what {@code /user/...} destinations resolve. */
    record UserPrincipal(UUID id) implements Principal {

        @Override
        public String getName() {
            return id.toString();
        }
    }
}
