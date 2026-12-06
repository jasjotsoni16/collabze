-- Accounts and authentication tokens.
-- Profile columns (bio, avatar, links) arrive with the profiles migration in Phase 3.

create table users (
    id                uuid primary key,
    -- Stored trimmed and lowercase by the application; the check keeps it that way.
    email             varchar(254) not null,
    -- Stored as typed (for display); uniqueness ignores case via the index below.
    username          varchar(30)  not null,
    display_name      varchar(60)  not null,
    password_hash     varchar(100) not null,
    timezone          varchar(64),
    hours_per_week    integer,
    email_verified_at timestamptz,
    onboarded_at      timestamptz,
    created_at        timestamptz  not null,
    updated_at        timestamptz  not null,
    constraint users_email_lowercase check (email = lower(email)),
    constraint users_hours_per_week_range check (hours_per_week between 1 and 40)
);

create unique index users_email_key on users (email);
create unique index users_username_lower_key on users (lower(username));

-- Refresh tokens: only the SHA-256 hash of the random value is stored.
-- Every login starts a family; each refresh revokes the presented token and adds its replacement
-- to the same family. Presenting a revoked token again revokes the whole family (reuse detection).
create table refresh_tokens (
    id             uuid primary key,
    user_id        uuid        not null references users (id) on delete cascade,
    family_id      uuid        not null,
    token_hash     varchar(64) not null,
    expires_at     timestamptz not null,
    revoked_at     timestamptz,
    replaced_by_id uuid references refresh_tokens (id),
    created_at     timestamptz not null
);

create unique index refresh_tokens_token_hash_key on refresh_tokens (token_hash);
create index refresh_tokens_user_id_idx on refresh_tokens (user_id);
create index refresh_tokens_family_id_idx on refresh_tokens (family_id);

-- Single-use tokens sent by email (verify address, reset password). Hash only, short expiry.
create table email_tokens (
    id         uuid primary key,
    user_id    uuid        not null references users (id) on delete cascade,
    purpose    varchar(20) not null,
    token_hash varchar(64) not null,
    expires_at timestamptz not null,
    used_at    timestamptz,
    created_at timestamptz not null,
    constraint email_tokens_purpose_check check (purpose in ('VERIFY_EMAIL', 'RESET_PASSWORD'))
);

create unique index email_tokens_token_hash_key on email_tokens (token_hash);
create index email_tokens_user_purpose_idx on email_tokens (user_id, purpose);
