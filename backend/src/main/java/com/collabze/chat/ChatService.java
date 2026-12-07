package com.collabze.chat;

import com.collabze.common.error.ApiException;
import com.collabze.common.error.NotFoundException;
import com.collabze.common.ratelimit.RateLimiter;
import com.collabze.realtime.RealtimePublisher;
import com.collabze.team.TeamAccessService;
import com.collabze.team.TeamMembership;
import com.collabze.team.TeamService;
import com.collabze.user.UserService;
import com.collabze.user.UserService.Member;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A team's chat: members only (404 for anyone else), stored first and broadcast after commit. */
@Service
public class ChatService {

    static final int PAGE_SIZE = 50;
    /** Senders can fix a message for this long. */
    static final Duration EDIT_WINDOW = Duration.ofMinutes(15);

    private final ChatStore store;
    private final TeamAccessService access;
    private final TeamService teams;
    private final UserService users;
    private final RealtimePublisher realtime;
    private final RateLimiter rateLimiter;
    private final ChatProperties properties;
    private final Clock clock;

    ChatService(ChatStore store, TeamAccessService access, TeamService teams, UserService users,
            RealtimePublisher realtime, RateLimiter rateLimiter, ChatProperties properties, Clock clock) {
        this.store = store;
        this.access = access;
        this.teams = teams;
        this.users = users;
        this.realtime = realtime;
        this.rateLimiter = rateLimiter;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public ChatMessageView send(UUID teamId, UUID senderId, String body) {
        access.requireMember(teamId, senderId);
        rateLimiter.check("chat-send", senderId.toString(), properties.sendLimit());
        Instant now = clock.instant();
        UUID id = UUID.randomUUID();
        store.insert(id, teamId, senderId, body.strip(), now);
        store.markRead(teamId, senderId, now);  // your own message does not make the chat unread for you
        teams.recordActivity(teamId, senderId);
        ChatMessageView message = view(store.find(teamId, id).orElseThrow());
        realtime.toTeam(teamId, "chat", ChatMessageView.Event.created(message));
        return message;
    }

    /** @param beforeId the oldest id already shown, or null for the newest messages */
    @Transactional(readOnly = true)
    public ChatMessageView.Page history(UUID teamId, UUID viewerId, UUID beforeId) {
        access.requireMember(teamId, viewerId);
        List<ChatStore.Row> rows = store.page(teamId, beforeId, PAGE_SIZE + 1);
        boolean hasMore = rows.size() > PAGE_SIZE;
        List<ChatStore.Row> page = hasMore ? rows.subList(0, PAGE_SIZE) : rows;
        Map<UUID, Member> senders = users.members(
                page.stream().map(ChatStore.Row::senderId).filter(Objects::nonNull).distinct().toList());
        return new ChatMessageView.Page(page.stream().map(row -> view(row, senders)).toList(), hasMore);
    }

    /** The sender fixes their message within {@link #EDIT_WINDOW}. */
    @Transactional
    public ChatMessageView edit(UUID teamId, UUID messageId, UUID userId, String body) {
        access.requireMember(teamId, userId);
        ChatStore.Row row = live(teamId, messageId);
        if (!userId.equals(row.senderId())) {
            throw notFound();
        }
        if (row.createdAt().toInstant().plus(EDIT_WINDOW).isBefore(clock.instant())) {
            throw new ApiException(HttpStatus.CONFLICT, "Too late to edit",
                    "Messages can be edited for 15 minutes after sending.", "edit_window_closed");
        }
        store.edit(messageId, body.strip(), clock.instant());
        ChatMessageView message = view(store.find(teamId, messageId).orElseThrow());
        realtime.toTeam(teamId, "chat", ChatMessageView.Event.updated(message));
        return message;
    }

    /** The sender, or the team's owner (moderation), removes a message. It stays as "message deleted". */
    @Transactional
    public void delete(UUID teamId, UUID messageId, UUID userId) {
        TeamMembership me = access.requireMember(teamId, userId);
        ChatStore.Row row = live(teamId, messageId);
        if (!userId.equals(row.senderId()) && !me.isOwner()) {
            throw notFound();
        }
        store.softDelete(messageId, clock.instant());
        ChatMessageView message = view(store.find(teamId, messageId).orElseThrow());
        realtime.toTeam(teamId, "chat", ChatMessageView.Event.deleted(message));
    }

    /** Everything up to now counts as read for this member. */
    @Transactional
    public void markRead(UUID teamId, UUID userId) {
        access.requireMember(teamId, userId);
        store.markRead(teamId, userId, clock.instant());
    }

    /** Unread messages per team I am on (zero included). */
    @Transactional(readOnly = true)
    public List<ChatMessageView.Unread> unread(UUID userId) {
        return store.unread(userId).stream()
                .map(row -> new ChatMessageView.Unread(row.teamId(), row.count()))
                .toList();
    }

    /**
     * Who wrote a message {@code readerId} can see (a live message in one of their teams), for reports.
     *
     * @return the sender, or null if their account is gone
     * @throws NotFoundException if the reader cannot see it
     */
    @Transactional(readOnly = true)
    public UUID senderOf(UUID messageId, UUID readerId) {
        ChatStore.Row row = store.findById(messageId).filter(found -> found.deletedAt() == null)
                .orElseThrow(ChatService::notFound);
        if (!access.isActiveMember(row.teamId(), readerId)) {
            throw notFound();
        }
        return row.senderId();
    }

    private ChatStore.Row live(UUID teamId, UUID messageId) {
        return store.find(teamId, messageId).filter(row -> row.deletedAt() == null).orElseThrow(ChatService::notFound);
    }

    private ChatMessageView view(ChatStore.Row row) {
        List<UUID> sender = row.senderId() == null ? List.of() : List.of(row.senderId());
        return view(row, users.members(sender));
    }

    private static ChatMessageView view(ChatStore.Row row, Map<UUID, Member> senders) {
        Member member = row.senderId() == null ? null : senders.get(row.senderId());
        boolean deleted = row.deletedAt() != null;
        return new ChatMessageView(row.id(), row.teamId(),
                member == null ? null : new ChatMessageView.Sender(member.id(), member.username(),
                        member.displayName(), member.avatarUrl()),
                deleted ? null : row.body(), row.createdAt().toInstant(),
                row.editedAt() == null ? null : row.editedAt().toInstant(), deleted);
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Message not found.");
    }
}
