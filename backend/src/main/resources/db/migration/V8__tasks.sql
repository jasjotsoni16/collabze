-- Phase 8: the team task board.

create table tasks (
    id          uuid primary key,
    team_id     uuid         not null references teams (id) on delete cascade,
    -- #1, #2, ... per team, from teams.task_seq (UPDATE ... RETURNING), never MAX() + 1.
    number      integer      not null,
    title       varchar(200) not null,
    description varchar(5000),
    status      varchar(20)  not null,
    assignee_id uuid         references users (id) on delete set null,
    created_by  uuid         references users (id) on delete set null,
    -- Fractional rank inside a column: moving a card rewrites only its own row.
    -- Byte order ("C") so the database sorts ranks exactly as the server compares them.
    position    varchar(255) collate "C" not null,
    due_date    date,
    version     bigint       not null default 0,
    created_at  timestamptz  not null,
    updated_at  timestamptz  not null,
    constraint tasks_number_unique unique (team_id, number),
    constraint tasks_status_check check (status in ('TODO', 'IN_PROGRESS', 'DONE'))
);

-- The board reads one team's columns in rank order.
create index tasks_board_idx on tasks (team_id, status, position);
-- Unassigning someone who leaves a team.
create index tasks_assignee_idx on tasks (assignee_id) where assignee_id is not null;
