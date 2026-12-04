-- =============================================================================
-- LUMEN Staff Platform — intern trial automation
-- =============================================================================
-- Builds on 20261204000200_intern_role.sql and runs entirely in the database:
--
--   * public.notifications          in-app notifications (bell icon)
--   * public.intern_overview        live status of every trial (also handy in
--                                   the Supabase Table Editor)
--   * public.run_intern_automation()  sends the daily "no client yet" reminder,
--                                   the "trial ended" notice to the intern and the
--                                   "decision needed" notice to every admin.
--                                   Idempotent; pg_cron runs it every 15 minutes.
--   * public.decide_intern()        the admin's Keep / Remove decision, with the
--                                   rules enforced server-side.
--   * Interns can only log clients while their 7 days are running.
-- =============================================================================

-- Trial length in one place (the app uses the same value in src/lib/internship.ts).
create or replace function public.intern_trial_days()
returns integer
language sql
immutable
set search_path = ''
as $$ select 7 $$;

-- True while the signed-in user is an intern whose 7 days haven't run out.
create or replace function public.intern_trial_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.role::text = 'intern'
            and p.intern_started_at is not null
            and now() <= p.intern_started_at + make_interval(days => public.intern_trial_days())
       from public.profiles p
      where p.id = (select auth.uid())),
    false
  );
$$;

revoke execute on function public.intern_trial_active() from anon, public;
grant execute on function public.intern_trial_active() to authenticated;

-- Clients can only be logged during the trial (the UI already hides the form).
drop policy if exists "intern_clients: interns add their own" on public.intern_clients;
create policy "intern_clients: interns add their own during the trial"
  on public.intern_clients for insert to authenticated
  with check (intern_id = (select auth.uid()) and (select public.intern_trial_active()));

-- -----------------------------------------------------------------------------
-- Notifications
-- -----------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in (
                'intern_reminder',         -- daily: no client yet
                'intern_expired',          -- to the intern: 7 days are over
                'intern_decision_needed',  -- to admins: keep or remove
                'intern_kept'              -- to the intern: now staff
              )),
  title       text not null,
  body        text not null default '',
  link        text,
  -- Makes every automated notification idempotent (one per user per event).
  dedupe_key  text not null,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_kind_idx on public.notifications (kind, user_id);

alter table public.notifications enable row level security;

-- Rows are only created by the security-definer functions below.
revoke all on table public.notifications from anon, authenticated;
grant select, delete on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;

create policy "notifications: users read their own"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

-- Lets the admin dashboard show how many reminders each intern has received.
create policy "notifications: admins read intern reminders"
  on public.notifications for select to authenticated
  using (kind = 'intern_reminder' and (select public.is_admin()));

create policy "notifications: users mark their own as read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "notifications: users delete their own"
  on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Live status of every running or finished trial
-- -----------------------------------------------------------------------------
-- security_invoker: callers only see what RLS lets them see (admins: everyone,
-- interns: themselves, staff: nothing).
create view public.intern_overview
with (security_invoker = true)
as
select
  p.id                  as intern_id,
  p.full_name,
  p.email,
  p.intern_started_at   as started_at,
  w.ends_at,
  least(public.intern_trial_days(),
        floor(extract(epoch from (now() - p.intern_started_at)) / 86400)::integer + 1) as day,
  greatest(w.ends_at - now(), interval '0') as time_left,
  c.client_count,
  r.reminders_sent,
  r.last_reminder_at,
  case
    when now() < w.ends_at then 'active'
    when c.client_count >= 1 then 'qualified'
    else 'not_qualified'
  end as status
from public.profiles p
cross join lateral (
  select p.intern_started_at + make_interval(days => public.intern_trial_days()) as ends_at
) w
cross join lateral (
  select count(*)::integer as client_count
    from public.intern_clients ic
   where ic.intern_id = p.id
     and ic.created_at >= p.intern_started_at
     and ic.created_at <= w.ends_at
) c
cross join lateral (
  select count(*)::integer as reminders_sent, max(n.created_at) as last_reminder_at
    from public.notifications n
   where n.user_id = p.id
     and n.kind = 'intern_reminder'
     and n.created_at >= p.intern_started_at
) r
where p.role::text = 'intern'
  and p.intern_started_at is not null;

revoke all on table public.intern_overview from anon, authenticated;
grant select on table public.intern_overview to authenticated;

-- -----------------------------------------------------------------------------
-- Automation: reminders and expiry notices
-- -----------------------------------------------------------------------------
-- Safe to run any number of times: dedupe keys include the trial start, so each
-- reminder / notice is created once per trial (and again if the role is
-- re-assigned, which restarts the trial).
create or replace function public.run_intern_automation()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  trial_days constant integer := public.intern_trial_days();
  created integer := 0;
  n integer;
begin
  -- 1. One reminder per trial day while no client has been logged.
  insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
  select
    o.intern_id,
    'intern_reminder',
    format('დღე %s/%s: კლიენტი ჯერ არ მოგიყვანიათ', o.day, trial_days),
    format(
      'სტაჟირების გასაგრძელებლად %s დღეში სულ მცირე 1 კლიენტი უნდა მოიყვანოთ. დარჩენილია %s დღე (ვადა: %s).',
      trial_days,
      trial_days - o.day + 1,
      to_char(o.ends_at at time zone 'Asia/Tbilisi', 'DD.MM.YYYY HH24:MI')
    ),
    '/internship',
    format('intern-reminder:%s:%s', (extract(epoch from o.started_at) * 1000000)::bigint, o.day)
  from public.intern_overview o
  where o.status = 'active'
    and o.client_count = 0
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics n = row_count;
  created := created + n;

  -- 2. Trial over: tell the intern.
  insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
  select
    o.intern_id,
    'intern_expired',
    'სტაჟირების ვადა დასრულდა',
    case when o.status = 'qualified'
      then format('თქვენ მოიყვანეთ %s კლიენტი. ადმინისტრატორი მალე დაადასტურებს თქვენს დარჩენას გუნდში.', o.client_count)
      else 'ამ პერიოდში კლიენტი არ დაფიქსირებულა. საბოლოო გადაწყვეტილებას ადმინისტრატორი მიიღებს.'
    end,
    '/internship',
    format('intern-expired:%s', (extract(epoch from o.started_at) * 1000000)::bigint)
  from public.intern_overview o
  where o.status <> 'active'
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics n = row_count;
  created := created + n;

  -- 3. Trial over: ask every admin for a decision.
  insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
  select
    a.id,
    'intern_decision_needed',
    format('%s — სტაჟირება დასრულდა', coalesce(nullif(btrim(o.full_name), ''), o.email)),
    case when o.status = 'qualified'
      then format('მოიყვანა %s კლიენტი — შეგიძლიათ დატოვოთ ბიზნესში.', o.client_count)
      else 'კლიენტი არ მოუყვანია — შეგიძლიათ გაუშვათ ბიზნესიდან.'
    end,
    '/admin/interns',
    format('intern-expired:%s:%s', o.intern_id, (extract(epoch from o.started_at) * 1000000)::bigint)
  from public.intern_overview o
  cross join public.profiles a
  where o.status <> 'active'
    and a.role = 'admin'
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics n = row_count;
  created := created + n;

  return created;
end;
$$;

-- Idempotent and cheap, so the app also calls it on load as a catch-up in case
-- the scheduled job is delayed or pg_cron isn't enabled.
revoke execute on function public.run_intern_automation() from anon, public;
grant execute on function public.run_intern_automation() to authenticated;

-- -----------------------------------------------------------------------------
-- Admin decision after the 7 days
-- -----------------------------------------------------------------------------
create or replace function public.decide_intern(p_intern uuid, p_keep boolean)
returns public.app_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.intern_overview%rowtype;
  new_role public.app_role := case when p_keep then 'staff' else 'pending' end;
begin
  if not public.is_admin() then
    raise exception 'გადაწყვეტილების მიღება მხოლოდ ადმინისტრატორს შეუძლია' using errcode = '42501';
  end if;

  select * into o from public.intern_overview where intern_id = p_intern;
  if not found then
    raise exception 'ეს მომხმარებელი სტაჟიორი არ არის' using errcode = 'P0002';
  end if;
  if o.status = 'active' then
    raise exception 'სტაჟირების % დღე ჯერ არ დასრულებულა', public.intern_trial_days() using errcode = 'P0001';
  end if;
  if p_keep and o.status <> 'qualified' then
    raise exception 'ბიზნესში დასატოვებლად საჭიროა სულ მცირე 1 კლიენტი' using errcode = 'P0001';
  end if;

  -- protect_profile still runs (and still sees the admin's auth.uid()).
  update public.profiles set role = new_role where id = p_intern;

  -- The decision is made: clear the "decision needed" notice for every admin.
  update public.notifications
     set read_at = now()
   where kind = 'intern_decision_needed'
     and dedupe_key = format('intern-expired:%s:%s', p_intern, (extract(epoch from o.started_at) * 1000000)::bigint)
     and read_at is null;

  if p_keep then
    insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
    values (
      p_intern,
      'intern_kept',
      'გილოცავთ! თქვენ LUMEN-ის გუნდში რჩებით',
      'სტაჟირება წარმატებით დასრულდა — ახლა თანამშრომელი ხართ.',
      '/',
      format('intern-kept:%s', (extract(epoch from o.started_at) * 1000000)::bigint)
    )
    on conflict (user_id, dedupe_key) do nothing;
  end if;

  return new_role;
end;
$$;

revoke execute on function public.decide_intern(uuid, boolean) from anon, public;
grant execute on function public.decide_intern(uuid, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- Realtime + schedule
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;

-- Every 15 minutes, so reminders and expiry notices arrive shortly after each
-- intern's day boundary. Re-running this migration updates the same job.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('lumen-intern-automation', '*/15 * * * *', 'select public.run_intern_automation()');
  else
    raise notice 'pg_cron is not available: reminders will only be generated when someone opens the app.';
  end if;
end;
$$;
