package com.collabze.safety;

import com.collabze.chat.ChatService;
import com.collabze.common.error.ApiException;
import com.collabze.common.ratelimit.RateLimiter;
import com.collabze.idea.IdeaService;
import com.collabze.user.UserService;
import com.collabze.user.UserService.Member;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reports (kept for review; there is no moderator screen yet) and blocks. A block is private: the blocked person is
 * never told, and anything they cannot do looks like an ordinary refusal.
 */
@Service
public class SafetyService {

    private final SafetyStore store;
    private final IdeaService ideas;
    private final UserService users;
    private final ChatService chat;
    private final RateLimiter rateLimiter;
    private final SafetyProperties properties;
    private final Clock clock;

    SafetyService(SafetyStore store, IdeaService ideas, UserService users, ChatService chat, RateLimiter rateLimiter,
            SafetyProperties properties, Clock clock) {
        this.store = store;
        this.ideas = ideas;
        this.users = users;
        this.chat = chat;
        this.rateLimiter = rateLimiter;
        this.properties = properties;
        this.clock = clock;
    }

    /**
     * Files a report about something the reporter can see (404 otherwise). Reporting the same thing twice is
     * accepted and changes nothing.
     */
    @Transactional
    public void report(UUID reporterId, ReportTarget target, UUID targetId, ReportReason reason, String details) {
        UUID author = switch (target) {
            case IDEA -> ideas.ref(targetId).ownerId();
            case USER -> users.profile(targetId).id();
            case MESSAGE -> chat.senderOf(targetId, reporterId);
        };
        if (reporterId.equals(author)) {
            throw new ApiException(HttpStatus.CONFLICT, "That is yours",
                    "You cannot report your own " + target.name().toLowerCase() + ".", "own_content");
        }
        rateLimiter.check("report", reporterId.toString(), properties.reportLimit());
        String note = details == null || details.isBlank() ? null : details.strip();
        store.insertReport(reporterId, target, targetId, reason, note, clock.instant());
    }

    @Transactional
    public void block(UUID blockerId, UUID blockedId) {
        if (blockerId.equals(blockedId)) {
            throw new ApiException(HttpStatus.CONFLICT, "That is you", "You cannot block yourself.", "self_block");
        }
        users.profile(blockedId);  // 404 for someone who does not exist
        store.block(blockerId, blockedId, clock.instant());
    }

    @Transactional
    public void unblock(UUID blockerId, UUID blockedId) {
        store.unblock(blockerId, blockedId);
    }

    @Transactional(readOnly = true)
    public List<BlockedPerson> blocks(UUID blockerId) {
        List<SafetyStore.BlockRow> rows = store.blockedBy(blockerId);
        Map<UUID, Member> people = users.members(rows.stream().map(SafetyStore.BlockRow::blockedId).toList());
        return rows.stream()
                .filter(row -> people.containsKey(row.blockedId()))
                .map(row -> {
                    Member person = people.get(row.blockedId());
                    return new BlockedPerson(person.id(), person.username(), person.displayName(), person.avatarUrl(),
                            row.createdAt().toInstant());
                })
                .toList();
    }

    /** True if either person blocked the other (blocks keep both apart, whoever started it). */
    @Transactional(readOnly = true)
    public boolean blockedEitherWay(UUID a, UUID b) {
        return store.blockedEitherWay(a, b);
    }
}
