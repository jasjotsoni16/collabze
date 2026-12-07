-- Phase 6: personal notifications (with read state) and the shared team activity log, kept separate.

create table notifications (
    id           uuid primary key,
    recipient_id uuid        not null references users (id) on delete cascade,
    -- Who caused it; kept so names and avatars are current when the list is read.
    actor_id     uuid        references users (id) on delete set null,
    type         varchar(40) not null,
    payload      jsonb       not null default '{}'::jsonb,
    read_at      timestamptz,
    created_at   timestamptz not null
);

-- The list (newest first) and the unread count both start from the recipient.
create index notifications_recipient_idx on notifications (recipient_id, read_at, created_at desc);
create index notifications_recipient_created_idx on notifications (recipient_id, created_at desc, id desc);

create table activity_events (
    id         uuid primary key,
    team_id    uuid        not null references teams (id) on delete cascade,
    actor_id   uuid        references users (id) on delete set null,
    type       varchar(40) not null,
    payload    jsonb       not null default '{}'::jsonb,
    created_at timestamptz not null
);

create index activity_events_team_idx on activity_events (team_id, created_at desc, id desc);
