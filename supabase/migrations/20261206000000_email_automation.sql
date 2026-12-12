-- =============================================================================
-- LUMEN Staff Platform — internship history, monthly employee targets and
-- automated email (Georgian)
-- =============================================================================
-- Requires 20261204000000 … 20261204000800. Additive only: no table, row,
-- policy or cron job is dropped, and no existing role or date is changed.
--
--   * The internship stays EXACTLY public.intern_trial_days() = 7 days. This
--     migration does not redefine it. Each internship stores its own
--     started_at / ends_at / duration_days, so the rule is frozen per intern.
--
--   * public.internships                    one row per internship (history)
--       active -> awaiting_decision -> approved | rejected   (or cancelled when
--       an admin changes the role by hand). Never decided automatically.
--   * public.employee_monthly_performance   one row per employee per calendar
--       month (Asia/Tbilisi): target, qualified (= approved) clients, status,
--       reminder schedule. Old months are kept as history.
--   * public.email_notifications            the outbox AND the delivery log.
--       idempotency_key is unique: an email can never be queued twice.
--       pending -> processing -> sent | failed (retried with back-off) | skipped
--
--   Scheduling: the existing pg_cron job 'lumen-intern-automation'
--   (*/15 * * * *, "select public.run_intern_automation()") is NOT changed.
--   run_intern_automation() gains two extra steps that run only when called
--   without a user session (i.e. by pg_cron), each in its own exception block
--   so a failure can never break the existing intern automation:
--     1. public.run_lumen_tracking()   internship + monthly bookkeeping
--     2. public.run_email_automation() queue due emails + wake the sender
--
-- Delivery needs pg_net, two Vault secrets and the send-email-notifications
-- Edge Function (see supabase/functions/README.md). Until then emails stay
-- 'pending' — they are never reported as sent.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Rules and small helpers
-- -----------------------------------------------------------------------------
create or replace function public.employee_monthly_target()
returns integer
language sql
immutable
set search_path = ''
as $$ select 5 $$;

revoke execute on function public.employee_monthly_target() from anon, public;
grant execute on function public.employee_monthly_target() to authenticated;

-- First day of the month that contains p_day.
create or replace function public.lumen_month_start(p_day date)
returns date
language sql
immutable
set search_path = ''
as $$ select date_trunc('month', p_day::timestamp)::date $$;

revoke execute on function public.lumen_month_start(date) from anon, public;
grant execute on function public.lumen_month_start(date) to authenticated;

-- "11.12.2026 20:51" in Georgian time.
create or replace function public.lumen_ka_datetime(p_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$ select to_char(p_at at time zone 'Asia/Tbilisi', 'DD.MM.YYYY HH24:MI') $$;

create or replace function public.lumen_ka_month(p_month_start date)
returns text
language sql
immutable
set search_path = ''
as $$
  select (array['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი',
                'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'])
         [extract(month from p_month_start)::integer] || ' ' || extract(year from p_month_start)::integer
$$;

-- 1 -> "1-ლი", 3 -> "მე-3".
create or replace function public.lumen_ka_ordinal(n integer)
returns text
language sql
immutable
set search_path = ''
as $$ select case when n = 1 then '1-ლი' else 'მე-' || n end $$;

revoke execute on function public.lumen_ka_datetime(timestamptz) from anon, public, authenticated;
revoke execute on function public.lumen_ka_month(date) from anon, public, authenticated;
revoke execute on function public.lumen_ka_ordinal(integer) from anon, public, authenticated;

-- -----------------------------------------------------------------------------
-- Internship history
-- -----------------------------------------------------------------------------
create table public.internships (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  started_at        timestamptz not null,
  duration_days     integer not null check (duration_days between 1 and 60),
  ends_at           timestamptz not null,
  status            text not null default 'active'
                      check (status in ('active', 'awaiting_decision', 'approved', 'rejected', 'cancelled')),
  decision          text check (decision in ('approved', 'rejected')),
  decided_by        uuid references public.profiles (id) on delete set null,
  decided_at        timestamptz,
  decision_note     text check (decision_note is null or char_length(decision_note) <= 1000),
  -- When the 7 days ran out without a decision.
  awaiting_since    timestamptz,
  reminders_sent    integer not null default 0,
  last_reminder_at  timestamptz,
  next_reminder_at  timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, started_at),
  constraint internships_ends_at check (ends_at > started_at),
  constraint internships_decision_consistent check (
    (status in ('approved', 'rejected') and decision = status and decided_at is not null)
    or (status not in ('approved', 'rejected') and decision is null)
  )
);

-- At most one open internship per person.
create unique index internships_one_open_per_user
  on public.internships (user_id)
  where status in ('active', 'awaiting_decision');

create index internships_status_idx on public.internships (status, ends_at);

alter table public.internships enable row level security;

revoke all on table public.internships from anon, authenticated;
grant select on table public.internships to authenticated;

create policy "internships: users read their own"
  on public.internships for select to authenticated
  using (user_id = (select auth.uid()));

create policy "internships: admins read all"
  on public.internships for select to authenticated
  using ((select public.is_admin()));

create trigger internships_set_updated_at
  before update on public.internships
  for each row execute function public.set_updated_at();

-- Keeps the history in step with profiles. protect_profile (BEFORE UPDATE)
-- sets intern_started_at when the intern role is assigned; this runs after it.
create or replace function public.sync_internship_from_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days constant integer := public.intern_trial_days();
begin
  -- Role assigned (or re-assigned): open a new internship.
  if new.role::text = 'intern' and new.intern_started_at is not null
     and (tg_op = 'INSERT'
          or old.role::text <> 'intern'
          or old.intern_started_at is distinct from new.intern_started_at) then
    update public.internships
       set status = 'cancelled',
           next_reminder_at = null,
           decision_note = coalesce(decision_note, 'ახალი სტაჟირება დაიწყო')
     where user_id = new.id
       and status in ('active', 'awaiting_decision')
       and started_at <> new.intern_started_at;

    insert into public.internships (user_id, started_at, duration_days, ends_at, next_reminder_at)
    values (new.id, new.intern_started_at, v_days,
            new.intern_started_at + make_interval(days => v_days), new.intern_started_at)
    on conflict (user_id, started_at) do nothing;
  end if;

  -- Role changed by hand (not through decide_intern): the internship ends
  -- without a decision. decide_intern closes the row before changing the role,
  -- so its decisions are never overwritten here.
  if tg_op = 'UPDATE' and old.role::text = 'intern' and new.role::text <> 'intern' then
    update public.internships
       set status = 'cancelled',
           next_reminder_at = null,
           decision_note = coalesce(decision_note, format('როლი ხელით შეიცვალა: %s', new.role))
     where user_id = new.id
       and status in ('active', 'awaiting_decision');
  end if;

  return null;
end;
$$;

revoke execute on function public.sync_internship_from_profile() from anon, public, authenticated;

create trigger profiles_sync_internship
  after insert or update of role, intern_started_at on public.profiles
  for each row execute function public.sync_internship_from_profile();

-- Backfill the interns who are already running (their start times are kept
-- exactly; nothing in profiles is touched).
insert into public.internships (user_id, started_at, duration_days, ends_at, status, awaiting_since, next_reminder_at)
select
  p.id,
  p.intern_started_at,
  public.intern_trial_days(),
  p.intern_started_at + make_interval(days => public.intern_trial_days()),
  case when now() < p.intern_started_at + make_interval(days => public.intern_trial_days())
       then 'active' else 'awaiting_decision' end,
  case when now() < p.intern_started_at + make_interval(days => public.intern_trial_days())
       then null else p.intern_started_at + make_interval(days => public.intern_trial_days()) end,
  case when now() < p.intern_started_at + make_interval(days => public.intern_trial_days())
       then now() end
from public.profiles p
where p.role::text = 'intern'
  and p.intern_started_at is not null
on conflict (user_id, started_at) do nothing;

-- -----------------------------------------------------------------------------
-- Monthly employee performance
-- -----------------------------------------------------------------------------
create table public.employee_monthly_performance (
  id                   uuid primary key default gen_random_uuid(),
  employee_id          uuid not null references public.profiles (id) on delete cascade,
  year                 integer not null check (year between 2000 and 2200),
  month                integer not null check (month between 1 and 12),
  month_start          date generated always as (make_date(year, month, 1)) stored,
  target               integer not null default public.employee_monthly_target() check (target > 0),
  -- Approved (verified, non-duplicate) clients with a referral date in the month.
  qualified_clients    integer not null default 0 check (qualified_clients >= 0),
  remaining_clients    integer generated always as (greatest(target - qualified_clients, 0)) stored,
  status               text not null default 'in_progress' check (status in ('in_progress', 'achieved', 'missed')),
  target_met_at        timestamptz,
  tracking_started_at  timestamptz not null default now(),
  reminders_sent       integer not null default 0,
  last_reminder_at     timestamptz,
  next_reminder_at     timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (employee_id, year, month),
  constraint employee_monthly_performance_met check ((status = 'achieved') = (target_met_at is not null))
);

create index employee_monthly_performance_month_idx
  on public.employee_monthly_performance (month_start, status);

alter table public.employee_monthly_performance enable row level security;

revoke all on table public.employee_monthly_performance from anon, authenticated;
grant select on table public.employee_monthly_performance to authenticated;

create policy "employee_monthly_performance: employees read their own"
  on public.employee_monthly_performance for select to authenticated
  using (employee_id = (select auth.uid()));

create policy "employee_monthly_performance: admins read all"
  on public.employee_monthly_performance for select to authenticated
  using ((select public.is_admin()));

create trigger employee_monthly_performance_set_updated_at
  before update on public.employee_monthly_performance
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Email outbox + delivery log
-- -----------------------------------------------------------------------------
create table public.email_notifications (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles (id) on delete cascade,  -- recipient
  recipient_email      text not null check (char_length(btrim(recipient_email)) between 3 and 320),
  email_type           text not null check (email_type in (
                         'intern_daily',              -- day 1-6 countdown, day 7 final day
                         'intern_approved',           -- final decision
                         'intern_rejected',           -- final decision
                         'intern_awaiting_decision',  -- to admins, when 7 days end undecided
                         'employee_monthly_reminder', -- every 7 days below target
                         'employee_target_met'        -- once, when the month's target is met
                       )),
  idempotency_key      text not null unique,
  -- internships.id or employee_monthly_performance.id this email is about.
  related_id           uuid,
  subject              text not null,
  -- Paragraphs separated by blank lines (plain text; HTML is built by the sender).
  body                 text not null,
  -- facts: [[label, value], …], progress: {value, max}, cta: {label, path}, …
  details              jsonb not null default '{}'::jsonb,
  status               text not null default 'pending'
                         check (status in ('pending', 'processing', 'sent', 'failed', 'skipped')),
  retry_count          integer not null default 0 check (retry_count >= 0),  -- delivery attempts made
  max_attempts         integer not null default 5 check (max_attempts between 1 and 20),
  -- Next automatic retry of a failed email; null = no more automatic retries.
  next_attempt_at      timestamptz,
  scheduled_at         timestamptz not null default now(),
  -- After this the content is out of date: it is skipped, never sent late.
  expires_at           timestamptz not null,
  sent_at              timestamptz,
  error_message        text,
  provider_message_id  text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint email_notifications_sent check ((status = 'sent') = (sent_at is not null))
);

create index email_notifications_status_idx on public.email_notifications (status, scheduled_at);
create index email_notifications_user_idx on public.email_notifications (user_id, created_at desc);
create index email_notifications_created_idx on public.email_notifications (created_at desc);

alter table public.email_notifications enable row level security;

-- Read-only for the API. Written only by the security-definer functions below.
revoke all on table public.email_notifications from anon, authenticated;
grant select on table public.email_notifications to authenticated;

create policy "email_notifications: users read their own"
  on public.email_notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "email_notifications: admins read all"
  on public.email_notifications for select to authenticated
  using ((select public.is_admin()));

create trigger email_notifications_set_updated_at
  before update on public.email_notifications
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Monthly bookkeeping
-- -----------------------------------------------------------------------------
-- Queues the one congratulation email of a month (idempotent).
create or replace function public.queue_target_met_email(p_row uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  select m.*, p.email, p.full_name, p.role::text as role
    into r
    from public.employee_monthly_performance m
    join public.profiles p on p.id = m.employee_id
   where m.id = p_row;

  if not found or r.status <> 'achieved' or r.role <> 'staff'
     or nullif(btrim(r.email), '') is null
     or r.month_start <> public.lumen_month_start(public.lumen_today()) then
    return;
  end if;

  insert into public.email_notifications
    (user_id, recipient_email, email_type, idempotency_key, related_id, subject, body, details, expires_at)
  values (
    r.employee_id,
    btrim(r.email),
    'employee_target_met',
    format('employee-target-met:%s', r.id),
    r.id,
    format('LUMEN — გილოცავთ! %s-ის მიზანი შესრულებულია', public.lumen_ka_month(r.month_start)),
    concat_ws(E'\n\n',
      format('გამარჯობა, %s!', coalesce(nullif(btrim(r.full_name), ''), 'კოლეგა')),
      format('გილოცავთ! %s თვეში თქვენ %s დადასტურებული კლიენტი მოიყვანეთ და ყოველთვიური მიზანი (%s კლიენტი) შეასრულეთ.',
             public.lumen_ka_month(r.month_start), r.qualified_clients, r.target),
      format('ამ თვეში შეხსენებებს აღარ მიიღებთ. ახალი ათვლა დაიწყება %s-ს.',
             to_char((r.month_start + interval '1 month')::date, 'DD.MM.YYYY')),
      'შესანიშნავი შედეგია — გააგრძელეთ ასე!'),
    jsonb_build_object(
      'heading', 'ყოველთვიური მიზანი შესრულებულია',
      'facts', jsonb_build_array(
        jsonb_build_array('თვე', public.lumen_ka_month(r.month_start)),
        jsonb_build_array('მიზანი', format('%s კლიენტი', r.target)),
        jsonb_build_array('დადასტურებული კლიენტები', r.qualified_clients::text),
        jsonb_build_array('სტატუსი', 'შესრულებულია ✓')),
      'progress', jsonb_build_object('value', r.qualified_clients, 'max', r.target),
      'cta', jsonb_build_object('label', 'ჩემი კლიენტები', 'path', '/clients')),
    ((r.month_start + interval '1 month')::date)::timestamp at time zone 'Asia/Tbilisi'
  )
  on conflict (idempotency_key) do nothing;
end;
$$;

-- Recounts one employee-month from client_submissions. Reaching the target
-- marks it achieved, stops the reminders and queues the congratulation.
create or replace function public.sync_employee_month(p_employee uuid, p_month_start date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.employee_monthly_performance%rowtype;
  v_qualified integer;
begin
  select * into r
    from public.employee_monthly_performance
   where employee_id = p_employee and month_start = p_month_start
   for update;
  if not found then
    return;
  end if;

  select count(*)::integer into v_qualified
    from public.client_submissions cs
   where cs.employee_id = p_employee
     and cs.status = 'approved'
     and cs.referral_date >= p_month_start
     and cs.referral_date < (p_month_start + interval '1 month')::date;

  if v_qualified is distinct from r.qualified_clients then
    update public.employee_monthly_performance
       set qualified_clients = v_qualified
     where id = r.id;
  end if;

  -- Once achieved, a month stays achieved (history is never rewritten).
  if v_qualified >= r.target and r.status <> 'achieved' then
    update public.employee_monthly_performance
       set status = 'achieved', target_met_at = now(), next_reminder_at = null
     where id = r.id;
    perform public.queue_target_met_email(r.id);
  end if;
end;
$$;

-- Starts tracking a month for one employee (or every employee when null).
-- p_first_reminder: when the first reminder of the month is due.
create or replace function public.ensure_employee_month(p_employee uuid, p_first_reminder timestamptz)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month constant date := public.lumen_month_start(public.lumen_today());
  r record;
  n integer;
begin
  insert into public.employee_monthly_performance (employee_id, year, month, target, next_reminder_at)
  select p.id,
         extract(year from v_month)::integer,
         extract(month from v_month)::integer,
         public.employee_monthly_target(),
         p_first_reminder
    from public.profiles p
   where p.role::text = 'staff'
     and (p_employee is null or p.id = p_employee)
  on conflict (employee_id, year, month) do nothing;
  get diagnostics n = row_count;

  for r in
    select m.employee_id
      from public.employee_monthly_performance m
     where m.month_start = v_month
       and (p_employee is null or m.employee_id = p_employee)
  loop
    perform public.sync_employee_month(r.employee_id, v_month);
  end loop;

  return n;
end;
$$;

-- Keeps the monthly count live: approving the 5th client stops reminders
-- immediately (in the same transaction as the approval).
create or replace function public.client_submissions_sync_month()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.sync_employee_month(old.employee_id, public.lumen_month_start(old.referral_date));
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.sync_employee_month(new.employee_id, public.lumen_month_start(new.referral_date));
  end if;
  return null;
end;
$$;

create trigger client_submissions_sync_month
  after insert or delete or update of status, referral_date, employee_id on public.client_submissions
  for each row execute function public.client_submissions_sync_month();

revoke execute on function public.queue_target_met_email(uuid) from anon, public, authenticated;
revoke execute on function public.sync_employee_month(uuid, date) from anon, public, authenticated;
revoke execute on function public.ensure_employee_month(uuid, timestamptz) from anon, public, authenticated;
revoke execute on function public.client_submissions_sync_month() from anon, public, authenticated;

-- -----------------------------------------------------------------------------
-- Periodic bookkeeping (pg_cron, through run_intern_automation)
-- -----------------------------------------------------------------------------
create or replace function public.run_lumen_tracking()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_month constant date := public.lumen_month_start(public.lumen_today());
  changed integer := 0;
  n integer;
  r record;
begin
  -- Internships: 7 days over without a decision -> awaiting_decision.
  -- Nobody is hired or rejected automatically.
  update public.internships
     set status = 'awaiting_decision', awaiting_since = ends_at, next_reminder_at = null
   where status = 'active' and now() >= ends_at;
  get diagnostics n = row_count;
  changed := changed + n;

  -- Months that ended: recount (late approvals still count), then close.
  for r in
    select employee_id, month_start from public.employee_monthly_performance
     where status = 'in_progress' and month_start < v_month
  loop
    perform public.sync_employee_month(r.employee_id, r.month_start);
  end loop;

  update public.employee_monthly_performance
     set status = 'missed', next_reminder_at = null
   where status = 'in_progress' and month_start < v_month;
  get diagnostics n = row_count;
  changed := changed + n;

  -- Current month for every employee; first reminder at 10:00 Georgian time
  -- on the 1st (or right away for someone added mid-month).
  changed := changed + public.ensure_employee_month(
    null,
    greatest((v_month::timestamp + interval '10 hours') at time zone 'Asia/Tbilisi', now()));

  return changed;
end;
$$;

revoke execute on function public.run_lumen_tracking() from anon, public, authenticated;

-- -----------------------------------------------------------------------------
-- Which emails are due (idempotent; safe to run any number of times)
-- -----------------------------------------------------------------------------
create or replace function public.enqueue_email_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today  constant date := public.lumen_today();
  v_month  constant date := public.lumen_month_start(public.lumen_today());
  created integer := 0;
  n integer;
begin
  -- 1. Interns: one email per 24 hours from the start, to every intern whose
  --    internship is running. Day 1 "6 days remaining" … day 6 "1 day
  --    remaining", day 7 "final day". A missed day is not sent late.
  with due as (
    select
      i.id, i.user_id, i.started_at, i.ends_at, i.duration_days,
      btrim(p.email) as email,
      coalesce(nullif(btrim(p.full_name), ''), 'სტაჟიორო') as name,
      least(i.duration_days, floor(extract(epoch from (now() - i.started_at)) / 86400)::integer + 1) as day,
      coalesce(o.client_count, 0) as clients,
      coalesce(o.pending_clients, 0) as pending
    from public.internships i
    join public.profiles p on p.id = i.user_id
    left join public.intern_overview o on o.intern_id = i.user_id and o.started_at = i.started_at
    where i.status = 'active'
      and now() >= i.started_at
      and now() < i.ends_at
      and p.role::text = 'intern'
      and nullif(btrim(p.email), '') is not null
  ),
  ins as (
    insert into public.email_notifications
      (user_id, recipient_email, email_type, idempotency_key, related_id, subject, body, details, expires_at)
    select
      d.user_id,
      d.email,
      'intern_daily',
      format('intern-day:%s:%s', d.id, d.day),
      d.id,
      case when d.day >= d.duration_days
        then 'LUMEN — სტაჟირების ბოლო დღე'
        else format('LUMEN — სტაჟირება: დარჩენილია %s დღე', d.duration_days - d.day) end,
      concat_ws(E'\n\n',
        format('გამარჯობა, %s!', d.name),
        case when d.day >= d.duration_days
          then format('დღეს თქვენი სტაჟირების ბოლო, %s დღეა.', public.lumen_ka_ordinal(d.day))
          else format('დღეს თქვენი სტაჟირების %s დღეა. დარჩენილია %s დღე.',
                      public.lumen_ka_ordinal(d.day), d.duration_days - d.day) end,
        case
          when d.clients >= 1 then format('პირობა შესრულებულია — გყავთ %s დადასტურებული კლიენტი.', d.clients)
          when d.pending >= 1 then format('თქვენი %s კლიენტი ელოდება ადმინისტრატორის დადასტურებას და დადასტურების შემდეგ ჩაითვლება.', d.pending)
          else 'გუნდში დასარჩენად სტაჟირების დასრულებამდე სულ მცირე 1 კლიენტი უნდა მოიყვანოთ.' end,
        case when d.day >= d.duration_days
          then format('სტაჟირება სრულდება დღეს, %s-ზე (თბილისის დრო). საბოლოო გადაწყვეტილებას ადმინისტრაცია მალე გაცნობებთ.',
                      to_char(d.ends_at at time zone 'Asia/Tbilisi', 'HH24:MI'))
          else format('სტაჟირება სრულდება: %s (თბილისის დრო).', public.lumen_ka_datetime(d.ends_at)) end,
        'წარმატებებს გისურვებთ!'),
      jsonb_build_object(
        'heading', case when d.day >= d.duration_days then 'სტაჟირების ბოლო დღე'
                        else format('დარჩენილია %s დღე', d.duration_days - d.day) end,
        'day', d.day,
        'days_left', d.duration_days - d.day,
        'facts', jsonb_build_array(
          jsonb_build_array('დღე', format('%s / %s', d.day, d.duration_days)),
          jsonb_build_array('დაწყება', public.lumen_ka_datetime(d.started_at)),
          jsonb_build_array('დასრულება', public.lumen_ka_datetime(d.ends_at)),
          jsonb_build_array('დადასტურებული კლიენტები', d.clients::text)),
        'progress', jsonb_build_object('value', d.day, 'max', d.duration_days),
        'cta', jsonb_build_object('label', 'სტაჟირების გვერდი', 'path', '/internship')),
      least(d.started_at + make_interval(days => d.day), d.ends_at)
    from due d
    on conflict (idempotency_key) do nothing
    returning related_id, (details ->> 'day')::integer as day
  )
  update public.internships i
     set reminders_sent   = i.reminders_sent + 1,
         last_reminder_at = now(),
         next_reminder_at = case when ins.day < i.duration_days
                                 then i.started_at + make_interval(days => ins.day) end
    from ins
   where i.id = ins.related_id;
  get diagnostics n = row_count;
  created := created + n;

  -- 2. Admins: an internship ended without a decision (once per admin).
  insert into public.email_notifications
    (user_id, recipient_email, email_type, idempotency_key, related_id, subject, body, details, expires_at)
  select
    a.id,
    btrim(a.email),
    'intern_awaiting_decision',
    format('intern-awaiting:%s:%s', i.id, a.id),
    i.id,
    format('LUMEN — სტაჟიორი ელოდება გადაწყვეტილებას: %s', w.who),
    concat_ws(E'\n\n',
      format('გამარჯობა, %s!', coalesce(nullif(btrim(a.full_name), ''), 'ადმინისტრატორო')),
      format('%s-ის %s-დღიანი სტაჟირება დასრულდა %s-ზე, გადაწყვეტილება კი ჯერ არ მიღებულა.',
             w.who, i.duration_days, public.lumen_ka_datetime(i.ends_at)),
      case when coalesce(o.client_count, 0) >= 1
        then format('დადასტურებული კლიენტები: %s — შეგიძლიათ დატოვოთ გუნდში.', o.client_count)
        else 'დადასტურებული კლიენტი არ ჰყავს.' end,
      'გთხოვთ, მიიღოთ საბოლოო გადაწყვეტილება: ადმინისტრირება → სტაჟიორები. სისტემა ავტომატურად არავის აყვანს და არავის უარყოფს.'),
    jsonb_build_object(
      'heading', 'საჭიროა გადაწყვეტილება',
      'facts', jsonb_build_array(
        jsonb_build_array('სტაჟიორი', w.who),
        jsonb_build_array('დაწყება', public.lumen_ka_datetime(i.started_at)),
        jsonb_build_array('დასრულება', public.lumen_ka_datetime(i.ends_at)),
        jsonb_build_array('დადასტურებული კლიენტები', coalesce(o.client_count, 0)::text)),
      'cta', jsonb_build_object('label', 'გადაწყვეტილების მიღება', 'path', '/admin/interns')),
    now() + interval '7 days'
  from public.internships i
  join public.profiles ip on ip.id = i.user_id
  cross join lateral (select coalesce(nullif(btrim(ip.full_name), ''), ip.email) as who) w
  left join public.intern_overview o on o.intern_id = i.user_id and o.started_at = i.started_at
  cross join public.profiles a
  where i.status = 'awaiting_decision'
    and a.role::text = 'admin'
    and nullif(btrim(a.email), '') is not null
  on conflict (idempotency_key) do nothing;
  get diagnostics n = row_count;
  created := created + n;

  -- 3. Employees below target: a reminder every 7 days during the month.
  with due as (
    select
      m.id, m.employee_id, m.month_start, m.target, m.qualified_clients, m.remaining_clients,
      m.reminders_sent, m.next_reminder_at,
      btrim(p.email) as email,
      coalesce(nullif(btrim(p.full_name), ''), 'კოლეგა') as name,
      ((m.month_start + interval '1 month')::date - v_today) as days_left,
      (select count(*)::integer from public.client_submissions cs
        where cs.employee_id = m.employee_id and cs.status = 'pending'
          and cs.referral_date >= m.month_start
          and cs.referral_date < (m.month_start + interval '1 month')::date) as pending
    from public.employee_monthly_performance m
    join public.profiles p on p.id = m.employee_id
    where m.status = 'in_progress'
      and m.month_start = v_month
      and m.next_reminder_at <= now()
      and p.role::text = 'staff'
      and nullif(btrim(p.email), '') is not null
    for update of m skip locked
  ),
  ins as (
    insert into public.email_notifications
      (user_id, recipient_email, email_type, idempotency_key, related_id, subject, body, details, expires_at)
    select
      d.employee_id,
      d.email,
      'employee_monthly_reminder',
      format('employee-reminder:%s:%s', d.id, d.reminders_sent + 1),
      d.id,
      format('LUMEN — ყოველთვიური მიზანი: %s / %s (%s)', d.qualified_clients, d.target, public.lumen_ka_month(d.month_start)),
      concat_ws(E'\n\n',
        format('გამარჯობა, %s!', d.name),
        format('%s თვეში თქვენ გყავთ %s დადასტურებული კლიენტი %s-დან. მიზნის შესასრულებლად დარჩენილია %s კლიენტი, თვის დასრულებამდე კი — %s დღე.',
               public.lumen_ka_month(d.month_start), d.qualified_clients, d.target, d.remaining_clients, d.days_left),
        case when d.pending > 0 then format(
          'თქვენი %s კლიენტი ელოდება ადმინისტრატორის დადასტურებას და დადასტურების შემდეგ ჩაითვლება.', d.pending) end,
        format('გახსოვდეთ: ყოველ კალენდარულ თვეში სულ მცირე %s დადასტურებული კლიენტის მოყვანა LUMEN-ის თანამშრომლის ვალდებულებაა.', d.target),
        'წარმატებებს გისურვებთ!'),
      jsonb_build_object(
        'heading', format('დარჩენილია %s კლიენტი', d.remaining_clients),
        'facts', jsonb_build_array(
          jsonb_build_array('თვე', public.lumen_ka_month(d.month_start)),
          jsonb_build_array('მიზანი', format('%s კლიენტი', d.target)),
          jsonb_build_array('დადასტურებული კლიენტები', d.qualified_clients::text),
          jsonb_build_array('დარჩენილი კლიენტები', d.remaining_clients::text),
          jsonb_build_array('დარჩენილი დრო', format('%s დღე', d.days_left)),
          jsonb_build_array('სტატუსი', 'მიმდინარე — მიზანი ჯერ არ შესრულებულა')),
        'progress', jsonb_build_object('value', d.qualified_clients, 'max', d.target),
        'cta', jsonb_build_object('label', 'კლიენტის დამატება', 'path', '/clients')),
      least(now() + interval '7 days', ((d.month_start + interval '1 month')::date)::timestamp at time zone 'Asia/Tbilisi')
    from due d
    on conflict (idempotency_key) do nothing
    returning related_id
  )
  update public.employee_monthly_performance m
     set reminders_sent   = m.reminders_sent + 1,
         last_reminder_at = now(),
         -- Same time of day every 7 days; never in the past after an outage.
         next_reminder_at = case when d.next_reminder_at + interval '7 days' > now()
                                 then d.next_reminder_at + interval '7 days'
                                 else now() + interval '7 days' end
    from due d
   where m.id = d.id;
  get diagnostics n = row_count;
  created := created + n;

  return created;
end;
$$;

revoke execute on function public.enqueue_email_notifications() from anon, public, authenticated;

-- -----------------------------------------------------------------------------
-- Delivery (called by the send-email-notifications Edge Function)
-- -----------------------------------------------------------------------------
-- True while the reason for an email still holds; checked right before sending.
create or replace function public.email_notification_still_due(e public.email_notifications)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case e.email_type
    when 'intern_daily' then exists (
      select 1 from public.internships i
        join public.profiles p on p.id = i.user_id
       where i.id = e.related_id and i.status = 'active' and p.role::text = 'intern')
    when 'intern_approved' then exists (
      select 1 from public.internships i where i.id = e.related_id and i.status = 'approved')
    when 'intern_rejected' then exists (
      select 1 from public.internships i where i.id = e.related_id and i.status = 'rejected')
    when 'intern_awaiting_decision' then exists (
      select 1 from public.internships i
        join public.profiles a on a.id = e.user_id
       where i.id = e.related_id and i.status = 'awaiting_decision' and a.role::text = 'admin')
    when 'employee_monthly_reminder' then exists (
      select 1 from public.employee_monthly_performance m
        join public.profiles p on p.id = m.employee_id
       where m.id = e.related_id and m.status = 'in_progress' and p.role::text = 'staff')
    when 'employee_target_met' then exists (
      select 1 from public.employee_monthly_performance m
        join public.profiles p on p.id = m.employee_id
       where m.id = e.related_id and m.status = 'achieved' and p.role::text = 'staff')
    else false
  end;
$$;

revoke execute on function public.email_notification_still_due(public.email_notifications) from anon, public, authenticated;

create or replace function public.claim_email_notifications(p_limit integer default 25)
returns setof public.email_notifications
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- An attempt that never reported back (crash / timeout) is retried. The
  -- provider idempotency key (the row id) prevents a duplicate if it did go out.
  update public.email_notifications
     set status = 'failed',
         error_message = coalesce(error_message, 'მიწოდების მცდელობა არ დასრულებულა (timeout)'),
         next_attempt_at = case when retry_count < max_attempts then now() end
   where status = 'processing' and updated_at < now() - interval '10 minutes';

  update public.email_notifications
     set status = 'skipped', next_attempt_at = null,
         error_message = coalesce(error_message || ' · ', '') || 'ვადა გავიდა გაგზავნამდე'
   where status in ('pending', 'failed') and expires_at <= now();

  update public.email_notifications e
     set status = 'skipped', next_attempt_at = null,
         error_message = coalesce(e.error_message || ' · ', '') || 'აღარ არის აქტუალური (სტატუსი შეიცვალა)'
   where e.status in ('pending', 'failed') and not public.email_notification_still_due(e);

  return query
  update public.email_notifications e
     set status = 'processing', retry_count = e.retry_count + 1, next_attempt_at = null
   where e.id in (
     select x.id
       from public.email_notifications x
      where (x.status = 'pending' and x.scheduled_at <= now())
         or (x.status = 'failed' and x.next_attempt_at is not null and x.next_attempt_at <= now()
             and x.retry_count < x.max_attempts)
      order by x.scheduled_at, x.created_at
      limit greatest(1, least(coalesce(p_limit, 25), 100))
      for update skip locked
   )
  returning e.*;
end;
$$;

-- p_permanent: the provider rejected the email for good (bad address, …),
-- so it is not retried automatically. Otherwise: back-off 5, 10, 20, 40 min.
create or replace function public.complete_email_notification(
  p_id uuid,
  p_sent boolean,
  p_provider_id text default null,
  p_error text default null,
  p_permanent boolean default false
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.email_notifications
     set status              = case when p_sent then 'sent' else 'failed' end,
         sent_at             = case when p_sent then now() end,
         provider_message_id = coalesce(p_provider_id, provider_message_id),
         error_message       = case when p_sent then null else left(coalesce(p_error, 'უცნობი შეცდომა'), 1000) end,
         next_attempt_at     = case
                                 when p_sent or coalesce(p_permanent, false) or retry_count >= max_attempts then null
                                 else now() + make_interval(mins => 5 * power(2, greatest(retry_count - 1, 0))::integer)
                               end
   where id = p_id
     and status = 'processing';
$$;

revoke execute on function public.claim_email_notifications(integer) from anon, public, authenticated;
revoke execute on function public.complete_email_notification(uuid, boolean, text, text, boolean) from anon, public, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.claim_email_notifications(integer) to service_role;
    grant execute on function public.complete_email_notification(uuid, boolean, text, text, boolean) to service_role;
  end if;
end;
$$;

-- Wakes the Edge Function through pg_net when there is something to send.
-- Reads the project URL and shared secret from Supabase Vault; without them it
-- does nothing and the emails stay pending (visible to admins).
create or replace function public.dispatch_email_notifications()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_url text;
  secret text;
  request_id bigint;
begin
  if not exists (
    select 1 from public.email_notifications
     where (status = 'pending' and scheduled_at <= now())
        or (status = 'failed' and next_attempt_at <= now() and retry_count < max_attempts)
        or (status = 'processing' and updated_at < now() - interval '10 minutes')
  ) then
    return null;
  end if;

  if to_regnamespace('net') is null or to_regnamespace('vault') is null then
    raise notice 'pg_net or Vault is not available: emails stay pending.';
    return null;
  end if;

  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1'
     into base_url using 'lumen_project_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1'
     into secret using 'lumen_email_cron_secret';
  if nullif(base_url, '') is null or nullif(secret, '') is null then
    raise notice 'Email delivery is not configured (Vault: lumen_project_url / lumen_email_cron_secret): emails stay pending.';
    return null;
  end if;

  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 55000)'
     into request_id
    using rtrim(base_url, '/') || '/functions/v1/send-email-notifications',
          '{}'::jsonb,
          jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret);
  return request_id;
end;
$$;

-- Same, but never raises: used right after an admin action so a delivery
-- problem can't undo the action itself.
create or replace function public.try_dispatch_email_notifications()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.dispatch_email_notifications();
exception when others then
  raise warning 'LUMEN email dispatch failed: %', sqlerrm;
end;
$$;

create or replace function public.run_email_automation()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  created integer;
begin
  created := public.enqueue_email_notifications();
  perform public.dispatch_email_notifications();
  return created;
end;
$$;

revoke execute on function public.dispatch_email_notifications() from anon, public, authenticated;
revoke execute on function public.try_dispatch_email_notifications() from anon, public, authenticated;
revoke execute on function public.run_email_automation() from anon, public, authenticated;

-- -----------------------------------------------------------------------------
-- Admin: retry failed emails
-- -----------------------------------------------------------------------------
-- p_id = null retries every failed email that hasn't expired.
create or replace function public.retry_email_notifications(p_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if not public.is_admin() then
    raise exception 'ელფოსტის ხელახლა გაგზავნა მხოლოდ ადმინისტრატორს შეუძლია' using errcode = '42501';
  end if;

  if p_id is not null and not exists (
    select 1 from public.email_notifications where id = p_id and status = 'failed'
  ) then
    raise exception 'ხელახლა გაგზავნა შესაძლებელია მხოლოდ წარუმატებელი ელფოსტისთვის' using errcode = 'P0001';
  end if;
  if p_id is not null and exists (
    select 1 from public.email_notifications where id = p_id and expires_at <= now()
  ) then
    raise exception 'ამ ელფოსტის შინაარსი უკვე მოძველებულია და ხელახლა აღარ გაიგზავნება' using errcode = 'P0001';
  end if;

  update public.email_notifications
     set status = 'pending',
         scheduled_at = now(),
         next_attempt_at = null,
         -- One more automatic attempt after this manual one.
         max_attempts = least(greatest(max_attempts, retry_count + 2), 20)
   where status = 'failed'
     and expires_at > now()
     and (p_id is null or id = p_id);
  get diagnostics n = row_count;

  if n > 0 then
    perform public.try_dispatch_email_notifications();
  end if;
  return n;
end;
$$;

revoke execute on function public.retry_email_notifications(uuid) from anon, public;
grant execute on function public.retry_email_notifications(uuid) to authenticated;

-- Monthly counts for the analytics chart (admins only).
create or replace function public.email_delivery_series(p_months integer default 6)
returns table (month_start date, sent integer, failed integer, pending integer, skipped integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'ანალიტიკა მხოლოდ ადმინისტრატორისთვისაა' using errcode = '42501';
  end if;

  return query
  with months as (
    select (public.lumen_month_start(public.lumen_today()) - make_interval(months => g))::date as m
      from generate_series(0, greatest(1, least(coalesce(p_months, 6), 24)) - 1) g
  )
  select
    ms.m,
    count(e.id) filter (where e.status = 'sent')::integer,
    count(e.id) filter (where e.status = 'failed')::integer,
    count(e.id) filter (where e.status in ('pending', 'processing'))::integer,
    count(e.id) filter (where e.status = 'skipped')::integer
  from months ms
  left join public.email_notifications e
    on public.lumen_month_start((e.created_at at time zone 'Asia/Tbilisi')::date) = ms.m
  group by ms.m
  order by ms.m;
end;
$$;

revoke execute on function public.email_delivery_series(integer) from anon, public;
grant execute on function public.email_delivery_series(integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Admin decision (replaces 20261204000500): available from day 7 on, records
-- the decision in public.internships and queues exactly one decision email.
-- Error messages stay Georgian; the app translates them (src/lib/format.ts).
-- -----------------------------------------------------------------------------
create or replace function public.decide_intern(p_intern uuid, p_keep boolean)
returns public.app_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.intern_overview%rowtype;
  i public.internships%rowtype;
  who record;
  new_role public.app_role := case when p_keep then 'staff' else 'pending' end;
begin
  if not public.is_admin() then
    raise exception 'გადაწყვეტილების მიღება მხოლოდ ადმინისტრატორს შეუძლია' using errcode = '42501';
  end if;
  if p_keep is null then
    raise exception 'გადაწყვეტილება არასწორია' using errcode = '22023';
  end if;

  select * into o from public.intern_overview where intern_id = p_intern;
  if not found then
    raise exception 'ეს მომხმარებელი სტაჟიორი არ არის' using errcode = 'P0002';
  end if;

  -- Safety net for an intern without a history row (the trigger creates them).
  insert into public.internships (user_id, started_at, duration_days, ends_at)
  values (p_intern, o.started_at, public.intern_trial_days(),
          o.started_at + make_interval(days => public.intern_trial_days()))
  on conflict (user_id, started_at) do nothing;

  -- Row lock: two admins deciding at once are serialised; the second fails.
  select * into i from public.internships
   where user_id = p_intern and started_at = o.started_at
   for update;
  if i.status not in ('active', 'awaiting_decision') then
    raise exception 'ამ სტაჟირებაზე გადაწყვეტილება უკვე მიღებულია' using errcode = 'P0001';
  end if;
  -- The decision can be made on the final (7th) day or later.
  if now() < i.started_at + make_interval(days => i.duration_days - 1) then
    raise exception 'გადაწყვეტილების მიღება შესაძლებელია სტაჟირების ბოლო (%-ე) დღიდან', i.duration_days using errcode = 'P0001';
  end if;
  if p_keep and o.client_count < 1 then
    raise exception 'ბიზნესში დასატოვებლად საჭიროა სულ მცირე 1 კლიენტი' using errcode = 'P0001';
  end if;

  -- Close the internship first, so the profile trigger leaves it alone.
  update public.internships
     set status = case when p_keep then 'approved' else 'rejected' end,
         decision = case when p_keep then 'approved' else 'rejected' end,
         decided_by = (select auth.uid()),
         decided_at = now(),
         next_reminder_at = null
   where id = i.id;

  -- protect_profile still runs (and still sees the admin's auth.uid()).
  update public.profiles set role = new_role where id = p_intern;

  -- Monthly tracking starts right away for a new employee; first reminder in a day.
  if p_keep then
    perform public.ensure_employee_month(p_intern, now() + interval '1 day');
  end if;

  -- The decision is made: clear the "decision needed" notice for every admin.
  update public.notifications
     set read_at = now()
   where kind = 'intern_decision_needed'
     and dedupe_key = format('intern-expired:%s:%s', p_intern, (extract(epoch from o.started_at) * 1000000)::bigint)
     and read_at is null;

  if p_keep then
    insert into public.notifications (user_id, kind, title, body, title_en, body_en, link, dedupe_key)
    values (
      p_intern,
      'intern_kept',
      'გილოცავთ! თქვენ LUMEN-ის გუნდში რჩებით',
      'სტაჟირება წარმატებით დასრულდა — ახლა თანამშრომელი ხართ.',
      'Congratulations! You''re staying on the LUMEN team',
      'Your internship was a success — you are now a staff member.',
      '/',
      format('intern-kept:%s', (extract(epoch from o.started_at) * 1000000)::bigint)
    )
    on conflict (user_id, dedupe_key) do nothing;
  end if;

  -- Exactly one decision email per internship.
  select btrim(p.email) as email, coalesce(nullif(btrim(p.full_name), ''), 'სტაჟიორო') as name
    into who
    from public.profiles p where p.id = p_intern;

  if nullif(who.email, '') is not null then
    insert into public.email_notifications
      (user_id, recipient_email, email_type, idempotency_key, related_id, subject, body, details, expires_at)
    values (
      p_intern,
      who.email,
      case when p_keep then 'intern_approved' else 'intern_rejected' end,
      format('intern-decision:%s', i.id),
      i.id,
      case when p_keep
        then 'LUMEN — გილოცავთ! თქვენ LUMEN-ის გუნდის წევრი ხართ'
        else 'LUMEN — სტაჟირების შედეგი' end,
      case when p_keep then concat_ws(E'\n\n',
        format('გამარჯობა, %s!', who.name),
        'სიამოვნებით გაცნობებთ, რომ სტაჟირება წარმატებით დასრულდა და ადმინისტრაციამ გადაწყვიტა, დაგტოვოთ გუნდში. ამიერიდან თქვენ LUMEN-ის თანამშრომელი ხართ.',
        format('თანამშრომლის ყოველთვიური მიზანია %s დადასტურებული კლიენტი კალენდარულ თვეში. პროგრესს პლატფორმაზე ნახავთ, შეხსენებას კი ყოველ 7 დღეში ერთხელ მიიღებთ.',
               public.employee_monthly_target()),
        'კეთილი იყოს თქვენი მობრძანება გუნდში!')
      else concat_ws(E'\n\n',
        format('გამარჯობა, %s!', who.name),
        'გმადლობთ LUMEN-ში გატარებული სტაჟირებისთვის და გაწეული შრომისთვის.',
        'სამწუხაროდ, ადმინისტრაციამ გადაწყვიტა, რომ ამჯერად თანამშრომლის პოზიციაზე ვერ გადაგიყვანთ.',
        'წარმატებებს გისურვებთ მომავალში!')
      end,
      jsonb_build_object(
        'heading', case when p_keep then 'სტაჟირება წარმატებით დასრულდა' else 'სტაჟირება დასრულდა' end,
        'facts', jsonb_build_array(
          jsonb_build_array('დაწყება', public.lumen_ka_datetime(i.started_at)),
          jsonb_build_array('დასრულება', public.lumen_ka_datetime(i.ends_at)),
          jsonb_build_array('გადაწყვეტილება', case when p_keep then 'დადასტურებულია — თანამშრომელი' else 'უარყოფილია' end)),
        'cta', case when p_keep then jsonb_build_object('label', 'პლატფორმაზე შესვლა', 'path', '/') end),
      now() + interval '7 days'
    )
    on conflict (idempotency_key) do nothing;

    perform public.try_dispatch_email_notifications();
  end if;

  return new_role;
end;
$$;

revoke execute on function public.decide_intern(uuid, boolean) from anon, public;
grant execute on function public.decide_intern(uuid, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- The existing cron entry point (same body as 20261204000800, plus the two new
-- steps at the end, which run only for pg_cron — not when the app calls it).
-- -----------------------------------------------------------------------------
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
  -- 1. One countdown reminder per trial day, for every intern whose trial is running.
  insert into public.notifications (user_id, kind, title, body, title_en, body_en, link, dedupe_key)
  select
    o.intern_id,
    'intern_reminder',
    format('დღე %s/%s: დარჩენილია %s', o.day, trial_days, l.left_ka),
    case
      when o.client_count >= 1 then format(
        'პირობა შესრულებულია — გყავთ %s დადასტურებული კლიენტი. სტაჟირება სრულდება %s.',
        o.client_count, l.deadline)
      when o.pending_clients >= 1 then format(
        'თქვენი %s კლიენტი ელოდება ადმინისტრატორის დადასტურებას — დადასტურების შემდეგ ჩაითვლება. სტაჟირება სრულდება %s.',
        o.pending_clients, l.deadline)
      else format(
        'სტაჟირების გასაგრძელებლად %s დღეში სულ მცირე 1 კლიენტი უნდა მოიყვანოთ. ვადა: %s.',
        trial_days, l.deadline)
    end,
    format('Day %s/%s: %s left', o.day, trial_days, l.left_en),
    case
      when o.client_count >= 1 then format(
        'Requirement met — you have %s approved %s. Your internship ends on %s.',
        o.client_count, case when o.client_count = 1 then 'client' else 'clients' end, l.deadline)
      when o.pending_clients >= 1 then format(
        'Your %s %s waiting for an administrator''s approval and will count once approved. Your internship ends on %s.',
        o.pending_clients, case when o.pending_clients = 1 then 'client is' else 'clients are' end, l.deadline)
      else format(
        'To continue the internship, you need to bring at least 1 client within %s days. Deadline: %s.',
        trial_days, l.deadline)
    end,
    '/internship',
    format('intern-reminder:%s:%s', (extract(epoch from o.started_at) * 1000000)::bigint, o.day)
  from public.intern_overview o
  cross join lateral (
    select round(extract(epoch from o.time_left) / 3600)::integer as hours_left
  ) h
  cross join lateral (
    select
      concat_ws(' ',
        case when h.hours_left / 24 > 0 then format('%s დღე', h.hours_left / 24) end,
        case when h.hours_left % 24 > 0 or h.hours_left = 0 then format('%s საათი', h.hours_left % 24) end
      ) as left_ka,
      concat_ws(' ',
        case when h.hours_left / 24 > 0 then format('%s %s', h.hours_left / 24,
          case when h.hours_left / 24 = 1 then 'day' else 'days' end) end,
        case when h.hours_left % 24 > 0 or h.hours_left = 0 then format('%s %s', h.hours_left % 24,
          case when h.hours_left % 24 = 1 then 'hour' else 'hours' end) end
      ) as left_en,
      to_char(o.ends_at at time zone 'Asia/Tbilisi', 'DD.MM.YYYY HH24:MI') as deadline
  ) l
  where o.status = 'active'
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics n = row_count;
  created := created + n;

  -- 2. Trial over: tell the intern.
  insert into public.notifications (user_id, kind, title, body, title_en, body_en, link, dedupe_key)
  select
    o.intern_id,
    'intern_expired',
    'სტაჟირების ვადა დასრულდა',
    case when o.status = 'qualified'
      then format('თქვენ მოიყვანეთ %s კლიენტი. ადმინისტრატორი მალე დაადასტურებს თქვენს დარჩენას გუნდში.', o.client_count)
      else 'ამ პერიოდში კლიენტი არ დაფიქსირებულა. საბოლოო გადაწყვეტილებას ადმინისტრატორი მიიღებს.'
    end,
    'Your internship has ended',
    case when o.status = 'qualified'
      then format('You brought %s %s. An administrator will soon confirm that you stay on the team.',
                  o.client_count, case when o.client_count = 1 then 'client' else 'clients' end)
      else 'No client was recorded during this period. An administrator will make the final decision.'
    end,
    '/internship',
    format('intern-expired:%s', (extract(epoch from o.started_at) * 1000000)::bigint)
  from public.intern_overview o
  where o.status <> 'active'
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics n = row_count;
  created := created + n;

  -- 3. Trial over: ask every admin for a decision.
  insert into public.notifications (user_id, kind, title, body, title_en, body_en, link, dedupe_key)
  select
    a.id,
    'intern_decision_needed',
    format('%s — სტაჟირება დასრულდა', coalesce(nullif(btrim(o.full_name), ''), o.email)),
    case when o.status = 'qualified'
      then format('მოიყვანა %s კლიენტი — შეგიძლიათ დატოვოთ ბიზნესში.', o.client_count)
      else 'კლიენტი არ მოუყვანია — შეგიძლიათ გაუშვათ ბიზნესიდან.'
    end,
    format('%s — internship ended', coalesce(nullif(btrim(o.full_name), ''), o.email)),
    case when o.status = 'qualified'
      then format('Brought %s %s — you can keep them on the team.',
                  o.client_count, case when o.client_count = 1 then 'client' else 'clients' end)
      else 'Brought no clients — you can remove them from the team.'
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

  -- 4 + 5. pg_cron only (no user session). Each step is isolated: if it fails,
  -- steps 1-3 above are still committed and the next run tries again.
  if (select auth.uid()) is null then
    begin
      perform public.run_lumen_tracking();
    exception when others then
      raise warning 'LUMEN tracking failed: %', sqlerrm;
    end;

    begin
      created := created + public.run_email_automation();
    exception when others then
      raise warning 'LUMEN email automation failed: %', sqlerrm;
    end;
  end if;

  return created;
end;
$$;

revoke execute on function public.run_intern_automation() from anon, public;
grant execute on function public.run_intern_automation() to authenticated;

-- -----------------------------------------------------------------------------
-- Realtime + pg_net (the cron job itself is left exactly as it is)
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.email_notifications;
    alter publication supabase_realtime add table public.internships;
    alter publication supabase_realtime add table public.employee_monthly_performance;
  end if;
end;
$$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  else
    raise notice 'pg_net is not available: emails will be queued but not delivered.';
  end if;
end;
$$;
