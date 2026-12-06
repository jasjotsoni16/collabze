-- Profiles and skills.

-- Profile columns on the account. Links are stored as full https URLs (validated by the application).
alter table users
    add column bio           varchar(500),
    add column avatar_key    varchar(200),
    add column github_url    varchar(200),
    add column portfolio_url varchar(200);

-- Curated skill list. Users pick from it (no free text), so filters and matching compare like with like.
-- The slug is the stable identifier for URLs and filters; the name is for display.
create table skills (
    id       uuid primary key default gen_random_uuid(),
    name     varchar(40) not null,
    slug     varchar(40) not null,
    category varchar(20) not null,
    constraint skills_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    constraint skills_category_check check (category in
        ('LANGUAGE', 'FRONTEND', 'BACKEND', 'MOBILE', 'DATA', 'DEVOPS', 'DESIGN', 'PRODUCT', 'OTHER'))
);

create unique index skills_name_lower_key on skills (lower(name));
create unique index skills_slug_key on skills (slug);

-- A user's skills with a self-assessed level.
create table user_skills (
    user_id  uuid        not null references users (id) on delete cascade,
    skill_id uuid        not null references skills (id),
    level    varchar(12) not null,
    primary key (user_id, skill_id),
    constraint user_skills_level_check check (level in ('BEGINNER', 'INTERMEDIATE', 'ADVANCED'))
);

-- "Who knows X?" lookups (matching, filters) go from skill to users.
create index user_skills_skill_id_idx on user_skills (skill_id);

insert into skills (name, slug, category) values
    -- Languages
    ('JavaScript', 'javascript', 'LANGUAGE'),
    ('TypeScript', 'typescript', 'LANGUAGE'),
    ('Python', 'python', 'LANGUAGE'),
    ('Java', 'java', 'LANGUAGE'),
    ('Kotlin', 'kotlin', 'LANGUAGE'),
    ('Go', 'go', 'LANGUAGE'),
    ('Rust', 'rust', 'LANGUAGE'),
    ('C', 'c', 'LANGUAGE'),
    ('C++', 'cpp', 'LANGUAGE'),
    ('C#', 'csharp', 'LANGUAGE'),
    ('PHP', 'php', 'LANGUAGE'),
    ('Ruby', 'ruby', 'LANGUAGE'),
    ('Swift', 'swift', 'LANGUAGE'),
    ('Dart', 'dart', 'LANGUAGE'),
    ('Scala', 'scala', 'LANGUAGE'),
    ('Elixir', 'elixir', 'LANGUAGE'),
    ('SQL', 'sql', 'LANGUAGE'),
    ('Bash', 'bash', 'LANGUAGE'),
    -- Frontend
    ('HTML & CSS', 'html-css', 'FRONTEND'),
    ('React', 'react', 'FRONTEND'),
    ('Next.js', 'nextjs', 'FRONTEND'),
    ('Vue', 'vue', 'FRONTEND'),
    ('Nuxt', 'nuxt', 'FRONTEND'),
    ('Angular', 'angular', 'FRONTEND'),
    ('Svelte', 'svelte', 'FRONTEND'),
    ('SolidJS', 'solidjs', 'FRONTEND'),
    ('Astro', 'astro', 'FRONTEND'),
    ('Tailwind CSS', 'tailwind-css', 'FRONTEND'),
    ('Redux', 'redux', 'FRONTEND'),
    ('Three.js', 'threejs', 'FRONTEND'),
    ('D3.js', 'd3', 'FRONTEND'),
    ('Web accessibility', 'web-accessibility', 'FRONTEND'),
    ('Browser extensions', 'browser-extensions', 'FRONTEND'),
    -- Backend
    ('Node.js', 'nodejs', 'BACKEND'),
    ('Express', 'express', 'BACKEND'),
    ('NestJS', 'nestjs', 'BACKEND'),
    ('Spring Boot', 'spring-boot', 'BACKEND'),
    ('Django', 'django', 'BACKEND'),
    ('FastAPI', 'fastapi', 'BACKEND'),
    ('Flask', 'flask', 'BACKEND'),
    ('Ruby on Rails', 'rails', 'BACKEND'),
    ('Laravel', 'laravel', 'BACKEND'),
    ('ASP.NET Core', 'aspnet-core', 'BACKEND'),
    ('GraphQL', 'graphql', 'BACKEND'),
    ('REST API design', 'rest-api-design', 'BACKEND'),
    ('WebSockets', 'websockets', 'BACKEND'),
    ('PostgreSQL', 'postgresql', 'BACKEND'),
    ('MySQL', 'mysql', 'BACKEND'),
    ('MongoDB', 'mongodb', 'BACKEND'),
    ('Redis', 'redis', 'BACKEND'),
    ('SQLite', 'sqlite', 'BACKEND'),
    ('Firebase', 'firebase', 'BACKEND'),
    ('Supabase', 'supabase', 'BACKEND'),
    ('Kafka', 'kafka', 'BACKEND'),
    ('Authentication & security', 'auth-security', 'BACKEND'),
    -- Mobile
    ('React Native', 'react-native', 'MOBILE'),
    ('Flutter', 'flutter', 'MOBILE'),
    ('Android', 'android', 'MOBILE'),
    ('iOS', 'ios', 'MOBILE'),
    ('Expo', 'expo', 'MOBILE'),
    -- Data and AI
    ('Pandas', 'pandas', 'DATA'),
    ('NumPy', 'numpy', 'DATA'),
    ('Machine learning', 'machine-learning', 'DATA'),
    ('Deep learning', 'deep-learning', 'DATA'),
    ('PyTorch', 'pytorch', 'DATA'),
    ('TensorFlow', 'tensorflow', 'DATA'),
    ('scikit-learn', 'scikit-learn', 'DATA'),
    ('LLM apps', 'llm-apps', 'DATA'),
    ('Computer vision', 'computer-vision', 'DATA'),
    ('NLP', 'nlp', 'DATA'),
    ('Data visualisation', 'data-visualisation', 'DATA'),
    ('Data engineering', 'data-engineering', 'DATA'),
    ('Statistics', 'statistics', 'DATA'),
    -- DevOps and cloud
    ('Git', 'git', 'DEVOPS'),
    ('GitHub Actions', 'github-actions', 'DEVOPS'),
    ('Linux', 'linux', 'DEVOPS'),
    ('AWS', 'aws', 'DEVOPS'),
    ('Google Cloud', 'google-cloud', 'DEVOPS'),
    ('Azure', 'azure', 'DEVOPS'),
    ('Kubernetes', 'kubernetes', 'DEVOPS'),
    ('Terraform', 'terraform', 'DEVOPS'),
    ('Nginx', 'nginx', 'DEVOPS'),
    ('Vercel', 'vercel', 'DEVOPS'),
    ('Cloudflare', 'cloudflare', 'DEVOPS'),
    ('Monitoring & logging', 'monitoring-logging', 'DEVOPS'),
    ('Testing & QA', 'testing-qa', 'DEVOPS'),
    -- Design
    ('Figma', 'figma', 'DESIGN'),
    ('UI design', 'ui-design', 'DESIGN'),
    ('UX research', 'ux-research', 'DESIGN'),
    ('Prototyping', 'prototyping', 'DESIGN'),
    ('Design systems', 'design-systems', 'DESIGN'),
    ('Illustration', 'illustration', 'DESIGN'),
    ('Motion design', 'motion-design', 'DESIGN'),
    ('Branding', 'branding', 'DESIGN'),
    ('Game design', 'game-design', 'DESIGN'),
    -- Product
    ('Product management', 'product-management', 'PRODUCT'),
    ('Technical writing', 'technical-writing', 'PRODUCT'),
    ('Marketing', 'marketing', 'PRODUCT'),
    ('SEO', 'seo', 'PRODUCT'),
    ('Community building', 'community-building', 'PRODUCT'),
    -- Other
    ('Unity', 'unity', 'OTHER'),
    ('Godot', 'godot', 'OTHER'),
    ('Blockchain', 'blockchain', 'OTHER'),
    ('Embedded & IoT', 'embedded-iot', 'OTHER');
