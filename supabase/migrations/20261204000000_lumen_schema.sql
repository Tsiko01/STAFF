-- =============================================================================
-- LUMEN Staff Platform — schema, security and row level security
-- =============================================================================
-- Roles
--   pending : signed in with Google but not yet approved — sees no internal data
--   staff   : can read every staff-facing page
--   admin   : can read everything and manage content and people
--
-- Security model
--   * Every table has RLS enabled. The frontend uses the publishable (anon) key
--     only; there is no service-role key in the client.
--   * Roles live in public.profiles.role and can only be changed by an admin
--     (enforced by trigger + column privileges + RLS), never by the user.
--   * The first administrator is configured through public.admin_bootstrap,
--     which is invisible to the API and can only be written from the SQL editor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('pending', 'staff', 'admin');

-- -----------------------------------------------------------------------------
-- Shared helpers
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Profiles
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text check (full_name is null or char_length(full_name) <= 120),
  avatar_url  text,
  role        public.app_role not null default 'pending',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index profiles_role_idx on public.profiles (role);
create index profiles_email_idx on public.profiles (lower(email));
create index profiles_created_at_idx on public.profiles (created_at desc);

-- Emails listed here become administrators. Not exposed through the API:
-- RLS is enabled with no policies, and API roles have no privileges.
create table public.admin_bootstrap (
  email       text primary key check (email = lower(email)),
  created_at  timestamptz not null default now()
);

alter table public.admin_bootstrap enable row level security;
revoke all on table public.admin_bootstrap from anon, authenticated;

-- Role helpers (security definer so they can be used inside RLS policies
-- without recursive policy evaluation on public.profiles).
create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid());
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.role = 'admin' from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

create or replace function public.is_staff_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.role in ('staff', 'admin') from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

revoke execute on function public.current_app_role() from anon, public;
revoke execute on function public.is_admin() from anon, public;
revoke execute on function public.is_staff_member() from anon, public;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff_member() to authenticated;

-- Create a profile for every new auth user (Google sign-up).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := 'pending';
begin
  if exists (
    select 1 from public.admin_bootstrap b where b.email = lower(coalesce(new.email, ''))
  ) then
    v_role := 'admin';
  end if;

  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    v_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep email / avatar in sync with the Google account.
create or replace function public.handle_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles p
     set email      = coalesce(new.email, p.email),
         avatar_url = coalesce(new.raw_user_meta_data ->> 'avatar_url',
                               new.raw_user_meta_data ->> 'picture',
                               p.avatar_url),
         full_name  = coalesce(p.full_name,
                               new.raw_user_meta_data ->> 'full_name',
                               new.raw_user_meta_data ->> 'name')
   where p.id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_updated
  after update of email, raw_user_meta_data on auth.users
  for each row execute function public.handle_user_updated();

-- Adding an email to admin_bootstrap also promotes an existing account.
create or replace function public.handle_admin_bootstrap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set role = 'admin' where lower(email) = new.email;
  return new;
end;
$$;

create trigger on_admin_bootstrap_insert
  after insert on public.admin_bootstrap
  for each row execute function public.handle_admin_bootstrap();

-- Guard profile changes made through the API.
create or replace function public.protect_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Requests without a user JWT (SQL editor, service role, auth triggers) are trusted.
  if (select auth.uid()) is null then
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id
     or new.email is distinct from old.email
     or new.created_at is distinct from old.created_at then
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

create trigger protect_profile_before_update
  before update on public.profiles
  for each row execute function public.protect_profile();

-- Prevent deleting the last admin through cascade from auth.users.
create or replace function public.protect_last_admin_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'LUMEN needs at least one administrator' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

create trigger protect_last_admin_before_delete
  before delete on public.profiles
  for each row execute function public.protect_last_admin_delete();

alter table public.profiles enable row level security;

create policy "Profiles: users read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "Profiles: admins read all profiles"
  on public.profiles for select to authenticated
  using ((select public.is_admin()));

create policy "Profiles: users update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Profiles: admins update any profile"
  on public.profiles for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Column privileges: the API may only ever touch these two columns.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (full_name, role) on table public.profiles to authenticated;

-- -----------------------------------------------------------------------------
-- Message categories & templates
-- -----------------------------------------------------------------------------
create table public.message_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create unique index message_categories_name_key on public.message_categories (lower(btrim(name)));
create index message_categories_sort_idx on public.message_categories (sort_order, name);

create table public.message_templates (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid references public.message_categories (id) on delete set null,
  title        text not null check (char_length(btrim(title)) between 1 and 160),
  description  text not null default '' check (char_length(description) <= 500),
  content      text not null check (char_length(btrim(content)) between 1 and 10000),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index message_templates_category_idx on public.message_templates (category_id);
create index message_templates_sort_idx on public.message_templates (sort_order, created_at);

create trigger message_templates_set_updated_at
  before update on public.message_templates
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Pricing
-- -----------------------------------------------------------------------------
create table public.pricing_packages (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (char_length(btrim(name)) between 1 and 120),
  description          text not null default '' check (char_length(description) <= 600),
  price                numeric(12, 2) not null check (price >= 0),
  currency             text not null default 'GEL' check (currency ~ '^[A-Z]{3}$'),
  price_label          text not null default '' check (char_length(price_label) <= 60),
  features             text[] not null default '{}',
  page_count           text not null default '' check (char_length(page_count) <= 60),
  languages            text[] not null default '{}',
  additional_services  text[] not null default '{}',
  payment_conditions   text not null default '' check (char_length(payment_conditions) <= 2000),
  additional_notes     text not null default '' check (char_length(additional_notes) <= 2000),
  is_featured          boolean not null default false,
  sort_order           integer not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index pricing_packages_sort_idx on public.pricing_packages (sort_order, price);

create trigger pricing_packages_set_updated_at
  before update on public.pricing_packages
  for each row execute function public.set_updated_at();

create table public.payment_options (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(btrim(title)) between 1 and 120),
  description  text not null default '' check (char_length(description) <= 2000),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index payment_options_sort_idx on public.payment_options (sort_order, created_at);

create trigger payment_options_set_updated_at
  before update on public.payment_options
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Company information (About LUMEN page)
-- -----------------------------------------------------------------------------
create table public.company_information (
  id          uuid primary key default gen_random_uuid(),
  section     text not null check (section in ('about', 'mission', 'value', 'service')),
  title       text not null check (char_length(btrim(title)) between 1 and 160),
  content     text not null default '' check (char_length(content) <= 5000),
  icon        text check (icon is null or char_length(icon) <= 40),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index company_information_section_idx on public.company_information (section, sort_order);

create trigger company_information_set_updated_at
  before update on public.company_information
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- RLS for content tables: staff read, admins write.
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'message_categories',
    'message_templates',
    'pricing_packages',
    'payment_options',
    'company_information'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);

    execute format(
      'create policy "%s: staff can read" on public.%I for select to authenticated using ((select public.is_staff_member()))',
      t, t);
    execute format(
      'create policy "%s: admins can insert" on public.%I for insert to authenticated with check ((select public.is_admin()))',
      t, t);
    execute format(
      'create policy "%s: admins can update" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
      t, t);
    execute format(
      'create policy "%s: admins can delete" on public.%I for delete to authenticated using ((select public.is_admin()))',
      t, t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Realtime: lets open pages refresh as soon as an admin saves a change.
-- Realtime respects the RLS policies above.
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array[
      'profiles',
      'message_categories',
      'message_templates',
      'pricing_packages',
      'payment_options',
      'company_information'
    ]
    loop
      execute format('alter publication supabase_realtime add table public.%I', t);
    end loop;
  end if;
end;
$$;
