-- Applications to a role, and the team an idea gets on its first acceptance.

create table teams (
    id         uuid primary key,
    idea_id    uuid        not null references ideas (id) on delete cascade,
    name       varchar(100) not null,
    -- Per-team task numbers (Phase 8) come from UPDATE ... SET task_seq = task_seq + 1 RETURNING task_seq.
    task_seq   integer     not null default 0,
    created_at timestamptz not null,
    -- One team per idea; two first acceptances racing each other meet here.
    constraint teams_idea_unique unique (idea_id)
);

create table team_members (
    team_id        uuid        not null references teams (id) on delete cascade,
    user_id        uuid        not null references users (id) on delete cascade,
    -- The idea role the member fills; null for the owner. Freed again when they leave.
    role_id        uuid        references idea_roles (id) on delete set null,
    role_title     varchar(60) not null,
    team_role      varchar(10) not null,
    joined_at      timestamptz not null,
    last_active_at timestamptz not null,
    -- Members who leave keep their row (history, credit); rejoining clears it.
    left_at        timestamptz,
    primary key (team_id, user_id),
    constraint team_members_role_check check (team_role in ('OWNER', 'MEMBER'))
);

-- "My teams" goes from the user to their teams.
create index team_members_user_idx on team_members (user_id) where left_at is null;

create table applications (
    id           uuid primary key,
    idea_id      uuid          not null references ideas (id) on delete cascade,
    role_id      uuid          not null references idea_roles (id) on delete cascade,
    applicant_id uuid          not null references users (id) on delete cascade,
    message      varchar(1000) not null,
    status       varchar(10)   not null,
    created_at   timestamptz   not null,
    decided_at   timestamptz,
    constraint applications_status_check check (status in ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'))
);

-- One pending application per person per idea: apply for the role that fits best, not for all of them.
create unique index applications_one_pending_idx on applications (idea_id, applicant_id) where status = 'PENDING';
-- The owner's inbox for an idea, and "my applications".
create index applications_idea_idx on applications (idea_id, status, created_at desc);
create index applications_applicant_idx on applications (applicant_id, created_at desc);
