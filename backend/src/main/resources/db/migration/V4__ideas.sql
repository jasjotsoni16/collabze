-- Idea posts: the pitch, the roles the owner needs, and the commitment expected from members.

create table ideas (
    id             uuid primary key,
    owner_id       uuid         not null references users (id) on delete cascade,
    title          varchar(100) not null,
    -- Public pitch, shown on cards and in search results.
    summary        varchar(300) not null,
    -- Members only. Never part of search_vector, so it cannot leak through search (decision D14).
    details        text,
    stage          varchar(12)  not null,
    status         varchar(14)  not null,
    -- What the owner will do on the team, e.g. "Frontend developer".
    owner_role     varchar(60)  not null,
    hours_per_week integer      not null,
    duration_weeks integer      not null,
    -- Preferred time zone window as whole-hour UTC offsets; both null means "any time zone".
    timezone_from  integer,
    timezone_to    integer,
    -- Role titles joined by the application, so they can be searched (generated columns cannot read other tables).
    role_titles    varchar(500) not null default '',
    search_vector  tsvector generated always as (
        setweight(to_tsvector('english'::regconfig, title), 'A') ||
        setweight(to_tsvector('english'::regconfig, summary), 'B') ||
        setweight(to_tsvector('english'::regconfig, role_titles), 'B')
    ) stored,
    version        bigint       not null default 0,
    created_at     timestamptz  not null,
    updated_at     timestamptz  not null,
    constraint ideas_stage_check check (stage in ('IDEA', 'PROTOTYPE', 'BUILDING')),
    constraint ideas_status_check check (status in ('OPEN', 'TEAM_FORMING', 'IN_PROGRESS', 'SHIPPED', 'ABANDONED')),
    constraint ideas_hours_check check (hours_per_week between 1 and 40),
    constraint ideas_duration_check check (duration_weeks between 1 and 52),
    constraint ideas_timezone_check check (
        (timezone_from is null and timezone_to is null) or
        (timezone_from between -12 and 14 and timezone_to between -12 and 14 and timezone_from <= timezone_to))
);

-- Explore lists recruiting ideas newest first.
create index ideas_status_created_idx on ideas (status, created_at desc);
create index ideas_owner_idx on ideas (owner_id);
create index ideas_search_idx on ideas using gin (search_vector);

create table idea_roles (
    id          uuid primary key,
    idea_id     uuid        not null references ideas (id) on delete cascade,
    title       varchar(60) not null,
    description varchar(300),
    slots       integer     not null,
    -- Raised only by accepting an application, with a conditional UPDATE (Phase 5).
    filled      integer     not null default 0,
    position    integer     not null,
    constraint idea_roles_slots_check check (slots between 1 and 10),
    constraint idea_roles_filled_check check (filled >= 0 and filled <= slots)
);

create index idea_roles_idea_idx on idea_roles (idea_id);

create table idea_role_skills (
    role_id  uuid not null references idea_roles (id) on delete cascade,
    skill_id uuid not null references skills (id),
    primary key (role_id, skill_id)
);

-- "Ideas that need skill X" goes from skill to roles.
create index idea_role_skills_skill_idx on idea_role_skills (skill_id);

-- Skills attached to the idea itself: the planned tech stack, and the strengths the owner brings.
create table idea_skills (
    idea_id  uuid        not null references ideas (id) on delete cascade,
    skill_id uuid        not null references skills (id),
    kind     varchar(10) not null,
    primary key (idea_id, kind, skill_id),
    constraint idea_skills_kind_check check (kind in ('STACK', 'OWNER'))
);

create index idea_skills_skill_idx on idea_skills (skill_id);
