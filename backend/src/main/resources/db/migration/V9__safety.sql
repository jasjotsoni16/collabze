-- Phase 9: reports for review, and blocks between people.

create table reports (
    id          uuid primary key,
    reporter_id uuid         references users (id) on delete set null,
    target_type varchar(20)  not null,
    -- An idea, a user or a chat message; no foreign key, so a report outlives what it points at.
    target_id   uuid         not null,
    reason      varchar(30)  not null,
    details     varchar(1000),
    status      varchar(20)  not null default 'OPEN',
    created_at  timestamptz  not null,
    -- Reporting the same thing again changes nothing.
    constraint reports_once unique (reporter_id, target_type, target_id),
    constraint reports_target_check check (target_type in ('IDEA', 'USER', 'MESSAGE')),
    constraint reports_reason_check check (reason in ('SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'SCAM', 'OTHER')),
    constraint reports_status_check check (status in ('OPEN', 'DISMISSED', 'ACTIONED'))
);

-- The review queue: open reports, oldest first; and every report about one thing.
create index reports_status_idx on reports (status, created_at);
create index reports_target_idx on reports (target_type, target_id);

create table user_blocks (
    blocker_id uuid        not null references users (id) on delete cascade,
    blocked_id uuid        not null references users (id) on delete cascade,
    created_at timestamptz not null,
    primary key (blocker_id, blocked_id),
    constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

-- "Is either of these two blocking the other?" reads both directions.
create index user_blocks_blocked_idx on user_blocks (blocked_id, blocker_id);
