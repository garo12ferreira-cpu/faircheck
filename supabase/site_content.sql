-- Wording of the public pages. Each save adds a row; the newest row is shown.
create table if not exists public.site_content (
  id bigint generated always as identity primary key,
  content jsonb not null,
  saved_by text not null,
  saved_at timestamptz not null default now()
);
-- No policies: only the server, which uses the service role key, can read or write.
alter table public.site_content enable row level security;
grant select, insert on public.site_content to service_role;
