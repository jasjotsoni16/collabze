package com.collabze.realtime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.collabze.skill.SkillService;
import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import com.collabze.support.TeamFixtures;
import com.collabze.support.TestUsers;
import com.collabze.support.TestUsers.SignedInUser;
import java.lang.reflect.Type;

import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.messaging.converter.JacksonJsonMessageConverter;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import tools.jackson.databind.json.JsonMapper;

/** Real STOMP connections against the running server. */
@IntegrationTest
class RealtimeTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    int port;

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    SkillService skills;

    WebSocketStompClient client;
    SignedInUser owner;
    SignedInUser arjun;
    SignedInUser outsider;
    String teamId;

    @BeforeEach
    void setUp() {
        client = new WebSocketStompClient(new StandardWebSocketClient());
        client.setMessageConverter(new JacksonJsonMessageConverter());
        TestUsers users = new TestUsers(mvc, mailer);
        owner = users.signUp();
        arjun = users.signUp();
        outsider = users.signUp();
        teamId = new TeamFixtures(mvc, skills).team(owner, arjun);
    }

    @AfterEach
    void tearDown() {
        client.stop();
    }

    @Test
    void membersHearNewMessagesAfterTheyAreStored() throws Exception {
        Connection arjunLive = connect(arjun);
        BlockingQueue<Map<String, Object>> chat = arjunLive.subscribe("/topic/teams/" + teamId + "/chat");

        assertThat(mvc.post().uri("/api/v1/teams/" + teamId + "/messages")
                .header(HttpHeaders.AUTHORIZATION, owner.bearer()).contentType(MediaType.APPLICATION_JSON)
                .content(JSON.writeValueAsString(Map.of("body", "Standup at 6?"))).exchange()).hasStatus2xxSuccessful();

        Map<String, Object> event = chat.poll(10, TimeUnit.SECONDS);
        assertThat(event).isNotNull().containsEntry("type", "created");
        @SuppressWarnings("unchecked")
        Map<String, Object> message = (Map<String, Object>) event.get("message");
        assertThat(message).containsEntry("body", "Standup at 6?");
    }

    @Test
    void outsidersCannotSubscribeToATeam() throws Exception {
        Connection outsiderLive = connect(outsider);
        outsiderLive.subscribe("/topic/teams/" + teamId + "/chat");
        assertThat(outsiderLive.errors.poll(10, TimeUnit.SECONDS)).isNotNull();

        Connection sneaky = connect(outsider);
        sneaky.subscribe("/user/" + owner.id() + "/queue/notifications");
        assertThat(sneaky.errors.poll(10, TimeUnit.SECONDS)).isNotNull();
    }

    @Test
    void connectingNeedsAValidToken() {
        StompHeaders noToken = new StompHeaders();
        assertThatThrownBy(() -> client.connectAsync(url(), handshake(), noToken, new Handler()).get(10, TimeUnit.SECONDS))
                .isNotNull();
        StompHeaders badToken = new StompHeaders();
        badToken.add("Authorization", "Bearer not-a-jwt");
        assertThatThrownBy(() -> client.connectAsync(url(), handshake(), badToken, new Handler()).get(10, TimeUnit.SECONDS))
                .isNotNull();
    }

    @Test
    void notificationsArriveLive() throws Exception {
        Connection ownerLive = connect(owner);
        BlockingQueue<Map<String, Object>> inbox = ownerLive.subscribe("/user/queue/notifications");

        String other = new TeamFixtures(mvc, skills).team(outsider, owner);  // owner applies and is accepted
        assertThat(other).isNotBlank();

        // Earlier notifications (from setting up the first team) may still be arriving; look for this one.
        Map<String, Object> notification;
        do {
            notification = inbox.poll(15, TimeUnit.SECONDS);
        } while (notification != null && !"APPLICATION_ACCEPTED".equals(notification.get("type")));
        assertThat(notification).isNotNull().containsEntry("read", false);
    }

    // --- helpers ---

    String url() {
        return "ws://localhost:" + port + "/ws";
    }

    static WebSocketHttpHeaders handshake() {
        WebSocketHttpHeaders headers = new WebSocketHttpHeaders();
        headers.setOrigin("http://localhost:5173");
        return headers;
    }

    Connection connect(SignedInUser user) throws Exception {
        StompHeaders headers = new StompHeaders();
        headers.add("Authorization", user.bearer());
        Handler handler = new Handler();
        StompSession session = client.connectAsync(url(), handshake(), headers, handler).get(10, TimeUnit.SECONDS);
        return new Connection(session, handler.errors);
    }

    record Connection(StompSession session, BlockingQueue<Object> errors) {

        /** Subscribes and waits a moment so the broker has registered it before the test acts. */
        BlockingQueue<Map<String, Object>> subscribe(String destination) throws InterruptedException {
            BlockingQueue<Map<String, Object>> received = new LinkedBlockingQueue<>();
            session.subscribe(destination, new StompFrameHandler() {
                @Override
                public Type getPayloadType(StompHeaders headers) {
                    return Map.class;
                }

                @Override
                @SuppressWarnings("unchecked")
                public void handleFrame(StompHeaders headers, Object payload) {
                    received.add((Map<String, Object>) payload);
                }
            });
            Thread.sleep(500);
            return received;
        }
    }

    /** Collects ERROR frames and transport failures. */
    static class Handler extends StompSessionHandlerAdapter {

        final BlockingQueue<Object> errors = new LinkedBlockingQueue<>();

        @Override
        public void handleFrame(StompHeaders headers, Object payload) {
            errors.add(headers);
        }

        @Override
        public void handleException(StompSession session, StompCommand command, StompHeaders headers,
                byte[] payload, Throwable exception) {
            errors.add(exception);
        }

        @Override
        public void handleTransportError(StompSession session, Throwable exception) {
            errors.add(exception);
        }
    }

}
