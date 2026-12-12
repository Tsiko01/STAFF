-- =============================================================================
-- LUMEN Staff Platform — deleting members (history is kept)
-- =============================================================================
-- An administrator can delete a member with public.delete_member(). The
-- member's sign-in (auth.users + Google identity + sessions) is removed, so
-- they lose all access at once; their profile stays as a "deleted" record so
-- that everything they did keeps its owner and the company totals don't change:
-- registered clients, internship history, monthly results, emails and
-- notifications are all kept.
--
-- If the same person signs in with Google again later, Supabase creates a new
-- account and they start over as a new pending user (their email is also taken
-- off admin_bootstrap, so they never become admin again automatically).
--
-- Schema change: profiles.id no longer cascades from auth.users. Instead a
-- trigger marks the profile deleted when an auth user is removed (also when
-- someone deletes a user from the Supabase dashboard). No existing row is
-- changed by this migration.
-- Requires 20261204000000 … 20261206000000.
-- =============================================================================

alter table public.profiles
  add column deleted_at timestamptz,
  add column deleted_by uuid references public.profiles (id) on delete set null;

create index profiles_active_idx on public.profiles (role) where deleted_at is null;

-- Profiles outlive their sign-in.
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.profiles'::regclass
       and contype = 'f'
       and confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end;
$$;

-- A sign-in removed any other way (e.g. Supabase dashboard) still leaves a
-- deleted record, never a half-active profile.
create or replace function public.handle_auth_user_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.internships
     set status = 'cancelled', next_reminder_at = null,
         decision_note = coalesce(decision_note, 'წევრი წაიშალა')
   where user_id = old.id and status in ('active', 'awaiting_decision');

  update public.employee_monthly_performance
     set next_reminder_at = null
   where employee_id = old.id and status = 'in_progress';

  update public.email_notifications
     set status = 'skipped', next_attempt_at = null,
         error_message = coalesce(error_message || ' · ', '') || 'წევრი წაიშალა'
   where user_id = old.id and status in ('pending', 'failed');

  -- No user JWT here (or the deleting admin's): protect_profile lets an admin
  -- or a trusted context change the role.
  update public.profiles
     set role = 'pending', deleted_at = coalesce(deleted_at, now())
   where id = old.id;
  return old;
end;
$$;

revoke execute on function public.handle_auth_user_deleted() from anon, public, authenticated;

create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function public.handle_auth_user_deleted();

-- Adding an email to admin_bootstrap promotes only active accounts.
create or replace function public.handle_admin_bootstrap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set role = 'admin' where lower(email) = new.email and deleted_at is null;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- The admin action
-- -----------------------------------------------------------------------------
create or replace function public.delete_member(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles%rowtype;
begin
  if not public.is_admin() then
    raise exception 'წევრის წაშლა მხოლოდ ადმინისტრატორს შეუძლია' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'საკუთარი ანგარიშის წაშლა შეუძლებელია' using errcode = 'P0001';
  end if;

  select * into p from public.profiles where id = p_user for update;
  if not found or p.deleted_at is not null then
    raise exception 'წევრი ვერ მოიძებნა ან უკვე წაშლილია' using errcode = 'P0002';
  end if;
  if p.role = 'admin'
     and (select count(*) from public.profiles where role = 'admin' and deleted_at is null) <= 1 then
    raise exception 'LUMEN needs at least one administrator' using errcode = 'P0001';
  end if;

  update public.profiles set deleted_by = (select auth.uid()) where id = p_user;

  -- A later Google sign-in with the same email must start as pending.
  delete from public.admin_bootstrap b
   where b.email = lower(p.email)
     and not exists (
       select 1 from public.profiles o
        where lower(o.email) = b.email and o.id <> p_user and o.deleted_at is null);

  -- Removes the sign-in, Google identity and sessions; the trigger above turns
  -- the profile into a deleted record and stops reminders / pending emails.
  delete from auth.users where id = p_user;

  -- Profile without a sign-in (should not happen): mark it the same way.
  if not exists (select 1 from public.profiles where id = p_user and deleted_at is not null) then
    update public.profiles set role = 'pending', deleted_at = now() where id = p_user;
  end if;
end;
$$;

revoke execute on function public.delete_member(uuid) from anon, public;
grant execute on function public.delete_member(uuid) to authenticated;
