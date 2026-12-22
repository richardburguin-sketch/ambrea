-- 2.0.0-beta.16, D-99 (revient sur D-41): a deleted album is kept 30 days, then erased for good.
-- Counted and done by the service, never by a device: a phone with a wrong clock can erase nothing.

create extension if not exists pg_cron;

alter table public.albums add column deleted_at timestamptz;
-- Albums deleted before this rule: their 30 days start now
update public.albums set deleted_at = now() where deleted and not erased;

create function public.albums_note_deletion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.deleted then
    new.deleted_at := null;
  elsif tg_op = 'INSERT' or not old.deleted then
    new.deleted_at := now();
  else
    -- Never set by a device
    new.deleted_at := old.deleted_at;
  end if;
  return new;
end;
$$;
revoke all on function public.albums_note_deletion() from public, anon, authenticated;

create trigger albums_note_deletion
  before insert or update on public.albums
  for each row execute function public.albums_note_deletion();

-- The empty trace stays, newer than the deletion, so that the devices read it (D-73); the copies of
-- the photos then leave the storage from the app (D-64).
create function public.albums_erase_old()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  erased_count integer;
begin
  update public.albums
     set erased = true,
         data = '{}'::jsonb,
         updated_at = greatest(updated_at + 1, (extract(epoch from now()) * 1000)::bigint)
   where deleted and not erased and deleted_at < now() - interval '30 days';
  get diagnostics erased_count = row_count;
  return erased_count;
end;
$$;
revoke all on function public.albums_erase_old() from public, anon, authenticated;

-- Every night, 3:17 UTC
select cron.schedule('albums-erase-old', '17 3 * * *', 'select public.albums_erase_old()');
