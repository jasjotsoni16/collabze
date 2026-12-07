package com.collabze.realtime;

import java.util.UUID;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Pushes to connected clients. Inside a transaction the push waits for the commit, so nobody hears about data that
 * might still roll back (persist first, broadcast after). Delivery is best effort: clients refetch over REST when
 * they reconnect.
 */
@Service
public class RealtimePublisher {

    private final SimpMessagingTemplate messaging;

    RealtimePublisher(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    /** To everyone subscribed to {@code /topic/teams/{teamId}/{channel}}. */
    public void toTeam(UUID teamId, String channel, Object payload) {
        afterCommit(() -> messaging.convertAndSend("/topic/teams/" + teamId + "/" + channel, payload));
    }

    /** To one user's {@code /user/queue/notifications}, on every tab they have open. */
    public void notification(UUID userId, Object payload) {
        afterCommit(() -> messaging.convertAndSendToUser(userId.toString(), "/queue/notifications", payload));
    }

    private static void afterCommit(Runnable push) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    push.run();
                }
            });
        } else {
            push.run();
        }
    }
}
