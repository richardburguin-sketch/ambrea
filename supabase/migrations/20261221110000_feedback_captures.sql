-- 2.0.0-beta.6 « finitions », EV-84, D-72: a screen capture joined to a feedback. One image per
-- feedback, re-encoded as JPEG (2,000 px at most, no metadata) by the app, 5 MB at most, in a
-- private bucket that neither the site nor any user can read (read by Richard in Supabase),
-- 10 captures per account and per day.

alter table public.feedback
  add column capture_path text
    check (capture_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  add constraint feedback_capture_owner
    check (capture_path is null or (user_id is not null and split_part(capture_path, '/', 1) = user_id::text));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback-captures', 'feedback-captures', false, 5242880, array['image/jpeg']);

-- Captures sent by this account over the last day (the bucket has no read policy: counted here)
create function public.feedback_captures_today()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from storage.objects
  where bucket_id = 'feedback-captures'
    and owner_id = (select auth.uid())::text
    and created_at > now() - interval '1 day';
$$;
revoke all on function public.feedback_captures_today() from public, anon;
grant execute on function public.feedback_captures_today() to authenticated;

-- Sending only, in one's own folder, 10 a day; no read, no update, no delete for anyone
create policy "feedback-captures: owner sends, 10 a day" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'feedback-captures'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and public.feedback_captures_today() < 10
  );
