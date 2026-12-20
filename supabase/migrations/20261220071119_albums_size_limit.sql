alter table public.albums add constraint albums_data_size_check check (pg_column_size(data) <= 10485760);
alter table public.albums add constraint albums_schema_version_check check (schema_version between 1 and 1000);
