-- 2.0.0-beta.7, EV-97, D-73 (revient sur D-43): « Supprimer définitivement ». An account may
-- erase its own albums, and only those already deleted (kept online since, D-41): an album
-- in use can never be erased in one step. The copies of its photos then leave the storage
-- from the app, once no other album uses them (D-64).
create policy "albums: owner erases a deleted album" on public.albums
  for delete to authenticated
  using (user_id = (select auth.uid()) and deleted);
