create table if not exists automation_projects (
  id text primary key,
  owner_id text not null,
  title text not null,
  status text not null,
  updated_at timestamptz not null default now(),
  payload jsonb not null
);

create index if not exists automation_projects_updated_at_idx
  on automation_projects (updated_at desc);

create index if not exists automation_projects_owner_updated_at_idx
  on automation_projects (owner_id, updated_at desc);

alter table automation_projects enable row level security;

drop policy if exists "owners can read their own projects" on automation_projects;
create policy "owners can read their own projects"
  on automation_projects
  for select
  to authenticated
  using (owner_id = auth.uid()::text);

drop policy if exists "owners can insert their own projects" on automation_projects;
create policy "owners can insert their own projects"
  on automation_projects
  for insert
  to authenticated
  with check (owner_id = auth.uid()::text);

drop policy if exists "owners can update their own projects" on automation_projects;
create policy "owners can update their own projects"
  on automation_projects
  for update
  to authenticated
  using (owner_id = auth.uid()::text)
  with check (owner_id = auth.uid()::text);

insert into storage.buckets (id, name, public)
values ('comic-assets', 'comic-assets', false)
on conflict (id) do nothing;

drop policy if exists "owners can access their own storage folder" on storage.objects;
create policy "owners can access their own storage folder"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'comic-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owners can upload into their own storage folder" on storage.objects;
create policy "owners can upload into their own storage folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'comic-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owners can update their own storage folder" on storage.objects;
create policy "owners can update their own storage folder"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'comic-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'comic-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
