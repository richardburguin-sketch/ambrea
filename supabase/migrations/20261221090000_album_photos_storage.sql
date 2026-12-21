-- 2.0.0-beta.5 « stockage » (D-54, D-57, D-62 à D-65): the photos used in albums, kept in
-- the account's private storage, original file and thumbnail. Reserved to the account.

-- One row per photo kept for the account, written once both files are in the bucket
create table public.album_photos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{16,128}$'),
  size bigint not null check (size > 0 and size <= 52428800),
  name text not null check (char_length(name) between 1 and 255),
  mime text not null check (char_length(mime) <= 100),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  orientation smallint not null default 1 check (orientation between 1 and 8),
  taken_at bigint not null,
  date_estimated boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, fingerprint)
);
alter table public.album_photos enable row level security;
create policy "album_photos: owner reads" on public.album_photos
  for select to authenticated using (user_id = (select auth.uid()));
create policy "album_photos: owner inserts" on public.album_photos
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "album_photos: owner deletes" on public.album_photos
  for delete to authenticated using (user_id = (select auth.uid()));

-- Private bucket: « <account id>/<fingerprint> » (original) and « …/<fingerprint>.thumb » (preview)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'album-photos',
  'album-photos',
  false,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
        'image/avif', 'image/tiff', 'application/octet-stream']
);

create policy "album-photos: owner reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'album-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "album-photos: owner uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'album-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "album-photos: owner deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'album-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
