-- pages: one row per generated landing page (the gallery + analytics join key)
create extension if not exists "pgcrypto";

create table if not exists public.pages (
  id            uuid primary key default gen_random_uuid(),
  idea          text not null,
  page_id       text not null unique,          -- slug+id, also the PostHog page_id
  spec          jsonb,                          -- LandingPageSpec (null until generated)
  url           text,                           -- live *.vercel.app URL (null until deployed)
  deployment_id text,
  status        text not null default 'generating'
                check (status in ('generating','ready','error')),
  created_at    timestamptz not null default now()
);

create index if not exists pages_created_at_idx on public.pages (created_at desc);

-- RLS: anyone can read the gallery; writes go through the service-role server client only.
alter table public.pages enable row level security;

drop policy if exists "public read pages" on public.pages;
create policy "public read pages" on public.pages
  for select using (true);
-- (no insert/update policy → anon cannot write; service_role bypasses RLS)
