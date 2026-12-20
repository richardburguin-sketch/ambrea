-- EV-53 (D-38): user feedback, sent without an account. Insert only; nobody reads through the API.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  mode text not null check (mode in ('mission', 'free')),
  first_name text check (char_length(first_name) <= 60),
  rating smallint check (rating between 1 and 5),
  message text not null check (char_length(message) between 1 and 4000),
  app_version text check (char_length(app_version) <= 20),
  screen text check (char_length(screen) <= 200),
  user_id uuid references auth.users (id) on delete set null
);
alter table public.feedback enable row level security;
create policy "feedback: anyone may send" on public.feedback
  for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());
revoke select, update, delete on public.feedback from anon, authenticated;

-- EV-54 and MVP: albums saved online, one row per album, readable and writable by their owner
-- only. Photos never go to the server: an album references them by fingerprint.
create table public.albums (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^album:[0-9a-zA-Z-]{1,64}$'),
  data jsonb not null,
  schema_version smallint not null,
  updated_at bigint not null,
  deleted boolean not null default false,
  primary key (user_id, id)
);
alter table public.albums enable row level security;
create policy "albums: owner reads" on public.albums
  for select to authenticated using (user_id = auth.uid());
create policy "albums: owner inserts" on public.albums
  for insert to authenticated with check (user_id = auth.uid());
create policy "albums: owner updates" on public.albums
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
-- No delete policy: an album is never deleted from the server, only marked (D-41, D-43)
revoke delete on public.albums from anon, authenticated;
create index albums_user_updated on public.albums (user_id, updated_at);
