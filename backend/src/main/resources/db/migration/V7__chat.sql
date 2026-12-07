-- Phase 7: one chat channel per team, and how far each member has read.

create table chat_messages (
    id         uuid primary key,
    team_id    uuid          not null references teams (id) on delete cascade,
    sender_id  uuid          references users (id) on delete set null,
    body       varchar(4000) not null,
    created_at timestamptz   not null,
    edited_at  timestamptz,
    -- Soft delete: the row stays so the conversation keeps its shape; the body is never sent again.
    deleted_at timestamptz
);

-- History pages newest first by (created_at, id); unread counts scan a member's teams from their last read time.
create index chat_messages_team_idx on chat_messages (team_id, created_at desc, id desc);

create table chat_read_state (
    team_id      uuid        not null references teams (id) on delete cascade,
    user_id      uuid        not null references users (id) on delete cascade,
    last_read_at timestamptz not null,
    primary key (team_id, user_id)
);
