-- =============================================================================
-- LUMEN Staff Platform — intern role and 7-day client trial
-- =============================================================================
-- Interns can use every staff page. Their 7-day trial starts automatically when
-- an admin assigns the role (profiles.intern_started_at). They record the
-- clients they bring in (public.intern_clients); after 7 days admins either keep
-- them (role -> staff) or remove them (role -> pending).
--
-- The new enum value is compared as text below: Postgres doesn't allow a value
-- added by ALTER TYPE to be used as an enum literal in the same transaction.
-- =============================================================================

alter type public.app_role add value if not exists 'intern';

alter table public.profiles add column intern_started_at timestamptz;

-- Interns count as staff members for reading content.
create or replace function public.is_staff_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.role::text in ('staff', 'admin', 'intern') from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

create or replace function public.is_intern()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.role::text = 'intern' from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

revoke execute on function public.is_intern() from anon, public;
grant execute on function public.is_intern() to authenticated;

-- Same guard as before, plus: becoming an intern (re)starts the 7-day trial.
-- intern_started_at is not writable through the API (column privileges), so
-- only this trigger sets it.
create or replace function public.protect_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role::text = 'intern' and old.role::text <> 'intern' then
    new.intern_started_at := now();
  end if;

  -- Requests without a user JWT (SQL editor, service role, auth triggers) are trusted.
  if (select auth.uid()) is null then
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at
     or (new.intern_started_at is distinct from old.intern_started_at
         and not (new.role::text = 'intern' and old.role::text <> 'intern')) then
    raise exception 'This profile field cannot be changed' using errcode = '42501';
  end if;

  if new.role is distinct from old.role then
    if not public.is_admin() then
      raise exception 'Only administrators can change roles' using errcode = '42501';
    end if;

    if old.role = 'admin' and new.role <> 'admin'
       and (select count(*) from public.profiles where role = 'admin') <= 1 then
      raise exception 'LUMEN needs at least one administrator' using errcode = 'P0001';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Clients brought in by interns
-- -----------------------------------------------------------------------------
create table public.intern_clients (
  id           uuid primary key default gen_random_uuid(),
  intern_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  client_name  text not null check (char_length(btrim(client_name)) between 1 and 160),
  contact      text not null default '' check (char_length(contact) <= 160),
  note         text not null default '' check (char_length(note) <= 1000),
  created_at   timestamptz not null default now()
);

create index intern_clients_intern_idx on public.intern_clients (intern_id, created_at);

alter table public.intern_clients enable row level security;

revoke all on table public.intern_clients from anon, authenticated;
grant select, delete on table public.intern_clients to authenticated;
grant insert (client_name, contact, note) on table public.intern_clients to authenticated;

create policy "intern_clients: interns read their own"
  on public.intern_clients for select to authenticated
  using (intern_id = (select auth.uid()));

create policy "intern_clients: admins read all"
  on public.intern_clients for select to authenticated
  using ((select public.is_admin()));

create policy "intern_clients: interns add their own"
  on public.intern_clients for insert to authenticated
  with check (intern_id = (select auth.uid()) and (select public.is_intern()));

create policy "intern_clients: admins delete"
  on public.intern_clients for delete to authenticated
  using ((select public.is_admin()));

-- Live updates for the countdown banner and the admin dashboard.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.intern_clients;
  end if;
end;
$$;
