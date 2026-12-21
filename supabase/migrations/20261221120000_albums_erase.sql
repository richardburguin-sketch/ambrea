-- 2.0.0-beta.7, EV-97, D-73 (revient sur D-43): « Supprimer définitivement ».
-- An erased album keeps an empty trace online (id and dates only, no content): the other
-- devices read it and remove the album too, and none can send it back (review of PR #54).
-- Only an album already deleted (kept online since, D-41) can be erased, through the owner's
-- existing update rule; the copies of its photos then leave the storage from the app (D-64).

alter table public.albums
  add column erased boolean not null default false,
  add constraint albums_erased_is_deleted check (not erased or deleted);

-- Once erased, a row stays an empty trace: nothing (an older app included) can fill it again
create function public.albums_keep_erased()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.erased then
    raise exception 'album erased for good' using errcode = 'P0001';
  end if;
  if new.erased and not old.deleted then
    raise exception 'only a deleted album can be erased' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.albums_keep_erased() from public, anon, authenticated;

create trigger albums_keep_erased
  before update on public.albums
  for each row execute function public.albums_keep_erased();
