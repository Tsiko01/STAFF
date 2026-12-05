-- =============================================================================
-- LUMEN Staff Platform — client submissions, verification and analytics
-- =============================================================================
-- Staff and interns register the clients they bring in. Every submission
-- starts as 'pending' and only counts toward a person's results after an
-- administrator approves it.
--
--   * public.client_submissions          one row per registered client
--   * public.review_client_submission()  the ONLY way to approve / reject
--                                        (admins only, row-locked, once)
--   * public.employee_performance        per-person totals (RLS: admins see
--                                        everyone, others only themselves)
--   * public.client_submission_series()  day / week / month chart buckets
--   * notifications for new submissions (to admins) and decisions (to the
--     submitter)
--   * the intern trial now also counts approved submissions
--
-- Days, weeks (Monday start) and months follow Georgian time (Asia/Tbilisi).
-- Requires 20261204000000 … 20261204000500. Safe to run once; re-running fails
-- on "already exists" without changing data.
-- =============================================================================

-- "Today" in Georgia, used for referral dates and the analytics buckets.
create or replace function public.lumen_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Tbilisi')::date $$;

revoke execute on function public.lumen_today() from anon, public;
grant execute on function public.lumen_today() to authenticated;

-- Staff and interns may submit clients; admins review them instead.
create or replace function public.can_submit_clients()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.role::text in ('staff', 'intern') from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

revoke execute on function public.can_submit_clients() from anon, public;
grant execute on function public.can_submit_clients() to authenticated;

-- -----------------------------------------------------------------------------
-- Table
-- -----------------------------------------------------------------------------
create table public.client_submissions (
  id                uuid primary key default gen_random_uuid(),
  employee_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  client_name       text not null check (char_length(btrim(client_name)) between 1 and 160),
  client_phone      text not null check (char_length(btrim(client_phone)) between 3 and 40),
  -- Digits only: used to spot the same client submitted twice.
  phone_normalized  text generated always as (regexp_replace(client_phone, '\D', '', 'g')) stored,
  service           text not null default '' check (char_length(service) <= 160),
  referral_date     date not null default public.lumen_today(),
  notes             text not null default '' check (char_length(notes) <= 1000),
  status            text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason  text check (rejection_reason is null or char_length(rejection_reason) <= 1000),
  reviewed_by       uuid references public.profiles (id) on delete set null,
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint client_submissions_phone_digits check (char_length(regexp_replace(client_phone, '\D', '', 'g')) between 6 and 20),
  -- A pending row has no review data; a reviewed row always has a review time.
  constraint client_submissions_review_consistent check (
    (status = 'pending' and reviewed_at is null and reviewed_by is null and rejection_reason is null)
    or (status = 'approved' and reviewed_at is not null and rejection_reason is null)
    or (status = 'rejected' and reviewed_at is not null)
  )
);

create index client_submissions_employee_idx on public.client_submissions (employee_id, referral_date desc);
create index client_submissions_status_idx on public.client_submissions (status, created_at desc);
create index client_submissions_referral_idx on public.client_submissions (referral_date);

-- The same person can't have the same client open twice.
create unique index client_submissions_open_per_employee_key
  on public.client_submissions (employee_id, phone_normalized)
  where status <> 'rejected';

-- A client (by phone number) can be credited to only one person, once.
create unique index client_submissions_approved_phone_key
  on public.client_submissions (phone_normalized)
  where status = 'approved';

-- -----------------------------------------------------------------------------
-- Integrity triggers
-- -----------------------------------------------------------------------------
-- New rows are always pending and always belong to the person submitting them.
create or replace function public.client_submissions_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    new.employee_id := (select auth.uid());
  end if;

  new.status := 'pending';
  new.rejection_reason := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.created_at := now();
  new.updated_at := now();
  new.client_name := btrim(new.client_name);
  new.client_phone := btrim(new.client_phone);
  new.service := btrim(coalesce(new.service, ''));
  new.notes := btrim(coalesce(new.notes, ''));

  if new.referral_date > public.lumen_today() then
    raise exception 'კლიენტის მოყვანის თარიღი მომავალში ვერ იქნება' using errcode = '23514';
  end if;
  if new.referral_date < public.lumen_today() - 365 then
    raise exception 'კლიენტის მოყვანის თარიღი ერთ წელზე ძველი ვერ იქნება' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.client_submissions s
     where s.employee_id = new.employee_id
       and s.phone_normalized = regexp_replace(new.client_phone, '\D', '', 'g')
       and s.status <> 'rejected'
  ) then
    raise exception 'ეს კლიენტი უკვე გაქვთ დარეგისტრირებული' using errcode = '23505';
  end if;

  return new;
end;
$$;

create trigger client_submissions_before_insert
  before insert on public.client_submissions
  for each row execute function public.client_submissions_before_insert();

-- Once reviewed, a submission's status and review data can never change, for
-- anyone (this is what makes a second approval impossible). Client details are
-- frozen too, so what was approved is what stays on record.
create or replace function public.client_submissions_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status <> 'pending' then
    -- Only exception: the reviewer's account was deleted (ON DELETE SET NULL).
    if new.reviewed_by is null and old.reviewed_by is not null
       and (to_jsonb(new) - 'reviewed_by' - 'updated_at' - 'phone_normalized')
         = (to_jsonb(old) - 'reviewed_by' - 'updated_at' - 'phone_normalized') then
      return new;
    end if;
    raise exception 'ეს განაცხადი უკვე განხილულია' using errcode = 'P0001';
  end if;

  if new.id is distinct from old.id
     or new.employee_id is distinct from old.employee_id
     or new.client_name is distinct from old.client_name
     or new.client_phone is distinct from old.client_phone
     or new.service is distinct from old.service
     or new.referral_date is distinct from old.referral_date
     or new.notes is distinct from old.notes
     or new.created_at is distinct from old.created_at then
    raise exception 'განაცხადის მონაცემების შეცვლა შეუძლებელია' using errcode = '42501';
  end if;

  if new.status not in ('approved', 'rejected') then
    raise exception 'განაცხადის სტატუსი არასწორია' using errcode = '23514';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger client_submissions_before_update
  before update on public.client_submissions
  for each row execute function public.client_submissions_before_update();

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------
alter table public.client_submissions enable row level security;

-- No UPDATE privilege at all: statuses change only through review_client_submission().
revoke all on table public.client_submissions from anon, authenticated;
grant select, delete on table public.client_submissions to authenticated;
grant insert (client_name, client_phone, service, referral_date, notes)
  on table public.client_submissions to authenticated;

create policy "client_submissions: members read their own"
  on public.client_submissions for select to authenticated
  using (employee_id = (select auth.uid()));

create policy "client_submissions: admins read all"
  on public.client_submissions for select to authenticated
  using ((select public.is_admin()));

create policy "client_submissions: staff and interns submit their own"
  on public.client_submissions for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select public.can_submit_clients()));

-- Withdraw a submission that hasn't been reviewed yet.
create policy "client_submissions: members withdraw their own pending"
  on public.client_submissions for delete to authenticated
  using (employee_id = (select auth.uid()) and status = 'pending');

-- -----------------------------------------------------------------------------
-- Notifications
-- -----------------------------------------------------------------------------
-- Allow the new notification kinds (the original check constraint is unnamed).
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.notifications'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) like '%kind%'
  loop
    execute format('alter table public.notifications drop constraint %I', c.conname);
  end loop;
end;
$$;

alter table public.notifications
  add constraint notifications_kind_check check (kind in (
    'intern_reminder',
    'intern_expired',
    'intern_decision_needed',
    'intern_kept',
    'client_submitted',   -- to admins: a new client to verify
    'client_approved',    -- to the submitter
    'client_rejected'     -- to the submitter, with the reason
  ));

create or replace function public.display_name(p_profile uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(p.full_name), ''), p.email, '—') from public.profiles p where p.id = p_profile;
$$;

revoke execute on function public.display_name(uuid) from anon, public, authenticated;

-- Every admin hears about a new submission.
create or replace function public.client_submissions_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who text := coalesce(public.display_name(new.employee_id), '—');
begin
  insert into public.notifications (user_id, kind, title, body, title_en, body_en, link, dedupe_key)
  select
    a.id,
    'client_submitted',
    format('ახალი კლიენტი დასადასტურებლად: %s', new.client_name),
    format('დაარეგისტრირა: %s · მოყვანის თარიღი: %s', who, to_char(new.referral_date, 'DD.MM.YYYY')),
    format('New client to verify: %s', new.client_name),
    format('Submitted by %s · Referred on %s', who, to_char(new.referral_date, 'DD.MM.YYYY')),
    '/admin/verification',
    format('client-submitted:%s', new.id)
  from public.profiles a
  where a.role = 'admin'
    and a.id <> new.employee_id
  on conflict (user_id, dedupe_key) do nothing;
  return null;
end;
$$;

create trigger client_submissions_after_insert
  after insert on public.client_submissions
  for each row execute function public.client_submissions_after_insert();

-- A withdrawn submission no longer needs the admins' attention.
create or replace function public.client_submissions_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications
   where kind = 'client_submitted'
     and dedupe_key = format('client-submitted:%s', old.id);
  return null;
end;
$$;

create trigger client_submissions_after_delete
  after delete on public.client_submissions
  for each row execute function public.client_submissions_after_delete();

-- -----------------------------------------------------------------------------
-- Review (approve / reject) — admins only, exactly once per submission
-- -----------------------------------------------------------------------------
create or replace function public.review_client_submission(
  p_submission uuid,
  p_approve boolean,
  p_reason text default null
)
returns public.client_submissions
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.client_submissions%rowtype;
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
  holder text;
begin
  if not public.is_admin() then
    raise exception 'კლიენტის განხილვა მხოლოდ ადმინისტრატორს შეუძლია' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'განაცხადის სტატუსი არასწორია' using errcode = '22023';
  end if;
  if reason is not null and char_length(reason) > 1000 then
    raise exception 'უარის მიზეზი ძალიან გრძელია' using errcode = '22001';
  end if;

  -- Row lock: two admins clicking at the same time are serialised here, and
  -- the second one sees the status the first one set.
  select * into s from public.client_submissions where id = p_submission for update;
  if not found then
    raise exception 'განაცხადი ვერ მოიძებნა' using errcode = 'P0002';
  end if;
  if s.status <> 'pending' then
    raise exception 'ეს განაცხადი უკვე განხილულია' using errcode = 'P0001';
  end if;
  if s.employee_id = (select auth.uid()) then
    raise exception 'საკუთარი განაცხადის განხილვა შეუძლებელია' using errcode = '42501';
  end if;

  if p_approve then
    select public.display_name(o.employee_id) into holder
      from public.client_submissions o
     where o.phone_normalized = s.phone_normalized
       and o.status = 'approved'
     limit 1;
    if found then
      raise exception 'ეს კლიენტი უკვე დადასტურებულია (%)', holder using errcode = '23505';
    end if;
  end if;

  update public.client_submissions
     set status           = case when p_approve then 'approved' else 'rejected' end,
         rejection_reason = case when p_approve then null else reason end,
         reviewed_by      = (select auth.uid()),
         reviewed_at      = now()
   where id = s.id
     and status = 'pending'
  returning * into s;

  -- The submission is handled: clear the "to verify" notice for every admin.
  update public.notifications
     set read_at = now()
   where kind = 'client_submitted'
     and dedupe_key = format('client-submitted:%s', s.id)
     and read_at is null;

  insert into public.notifications (user_id, kind, title, body, title_en, body_en, link, dedupe_key)
  values (
    s.employee_id,
    case when p_approve then 'client_approved' else 'client_rejected' end,
    case when p_approve
      then format('კლიენტი დადასტურდა: %s', s.client_name)
      else format('კლიენტი უარყოფილია: %s', s.client_name) end,
    case when p_approve
      then 'ადმინისტრატორმა დაადასტურა თქვენი კლიენტი — ის უკვე ჩაითვალა თქვენს სტატისტიკაში.'
      when reason is not null then format('მიზეზი: %s', reason)
      else 'ადმინისტრატორმა ეს განაცხადი უარყო.' end,
    case when p_approve
      then format('Client approved: %s', s.client_name)
      else format('Client rejected: %s', s.client_name) end,
    case when p_approve
      then 'An administrator verified your client — it now counts toward your statistics.'
      when reason is not null then format('Reason: %s', reason)
      else 'An administrator rejected this submission.' end,
    '/clients',
    format('client-reviewed:%s', s.id)
  )
  on conflict (user_id, dedupe_key) do nothing;

  return s;
end;
$$;

revoke execute on function public.review_client_submission(uuid, boolean, text) from anon, public;
grant execute on function public.review_client_submission(uuid, boolean, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Analytics
-- -----------------------------------------------------------------------------
-- One row per staff member / intern (and anyone who ever submitted a client).
-- security_invoker: profiles + client_submissions RLS apply, so admins see
-- every person and everyone else sees only their own row.
-- "Brought in" dates are referral dates; only approved rows count as results.
create view public.employee_performance
with (security_invoker = true)
as
select
  p.id          as employee_id,
  p.full_name,
  p.email,
  p.avatar_url,
  p.role,
  s.total_submissions,
  s.approved,
  s.pending,
  s.rejected,
  s.approved_today,
  s.approved_this_week,
  s.approved_this_month,
  s.submitted_this_month,
  case when s.approved + s.rejected > 0
    then round(100.0 * s.approved / (s.approved + s.rejected), 1) end as approval_rate,
  case when s.approved + s.rejected > 0
    then round(100.0 * s.rejected / (s.approved + s.rejected), 1) end as rejection_rate,
  s.last_submitted_at,
  s.last_approved_at
from public.profiles p
cross join lateral (
  select
    count(*)::integer                                                       as total_submissions,
    count(*) filter (where cs.status = 'approved')::integer                 as approved,
    count(*) filter (where cs.status = 'pending')::integer                  as pending,
    count(*) filter (where cs.status = 'rejected')::integer                 as rejected,
    count(*) filter (where cs.status = 'approved'
                       and cs.referral_date = public.lumen_today())::integer as approved_today,
    count(*) filter (where cs.status = 'approved'
                       and cs.referral_date >= date_trunc('week', public.lumen_today()::timestamp)::date)::integer
                                                                            as approved_this_week,
    count(*) filter (where cs.status = 'approved'
                       and cs.referral_date >= date_trunc('month', public.lumen_today()::timestamp)::date)::integer
                                                                            as approved_this_month,
    count(*) filter (where cs.referral_date >= date_trunc('month', public.lumen_today()::timestamp)::date)::integer
                                                                            as submitted_this_month,
    max(cs.created_at)                                                      as last_submitted_at,
    max(cs.reviewed_at) filter (where cs.status = 'approved')               as last_approved_at
  from public.client_submissions cs
  where cs.employee_id = p.id
) s
where p.role::text in ('staff', 'intern') or s.total_submissions > 0;

revoke all on table public.employee_performance from anon, authenticated;
grant select on table public.employee_performance to authenticated;

-- Chart buckets for one person (p_employee) or, for admins, the whole company
-- (p_employee null). Every bucket is returned, including empty ones.
create or replace function public.client_submission_series(
  p_employee uuid,
  p_granularity text,
  p_points integer
)
returns table (bucket_start date, approved integer, pending integer, rejected integer)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  step interval;
  last_bucket date;
  first_bucket date;
begin
  if (select auth.uid()) is not null and not public.is_admin()
     and (p_employee is null or p_employee <> (select auth.uid())) then
    raise exception 'სხვისი ანალიტიკის ნახვა მხოლოდ ადმინისტრატორს შეუძლია' using errcode = '42501';
  end if;
  if p_granularity not in ('day', 'week', 'month') then
    raise exception 'invalid granularity: %', p_granularity using errcode = '22023';
  end if;
  if p_points is null or p_points < 1 or p_points > 120 then
    raise exception 'invalid number of points: %', p_points using errcode = '22023';
  end if;

  step := ('1 ' || p_granularity)::interval;
  last_bucket := date_trunc(p_granularity, public.lumen_today()::timestamp)::date;
  first_bucket := (last_bucket::timestamp - (p_points - 1) * step)::date;

  -- RLS on client_submissions applies here too (security invoker).
  return query
  with counts as (
    select
      date_trunc(p_granularity, cs.referral_date::timestamp)::date as bucket,
      count(*) filter (where cs.status = 'approved')::integer as approved,
      count(*) filter (where cs.status = 'pending')::integer  as pending,
      count(*) filter (where cs.status = 'rejected')::integer as rejected
    from public.client_submissions cs
    where cs.referral_date >= first_bucket
      and (p_employee is null or cs.employee_id = p_employee)
    group by 1
  )
  select
    b.bucket::date,
    coalesce(c.approved, 0),
    coalesce(c.pending, 0),
    coalesce(c.rejected, 0)
  from generate_series(first_bucket::timestamp, last_bucket::timestamp, step) as b(bucket)
  left join counts c on c.bucket = b.bucket::date
  order by b.bucket;
end;
$$;

revoke execute on function public.client_submission_series(uuid, text, integer) from anon, public;
grant execute on function public.client_submission_series(uuid, text, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Intern trial: approved submissions count as clients, and a pending one stops
-- the daily "no client yet" reminder. Legacy intern_clients rows still count.
-- (New column pending_clients is appended, so existing readers keep working.)
-- -----------------------------------------------------------------------------
create or replace view public.intern_overview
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
  c.client_count + cs.approved_count as client_count,
  r.reminders_sent,
  r.last_reminder_at,
  case
    when now() < w.ends_at then 'active'
    when c.client_count + cs.approved_count >= 1 then 'qualified'
    else 'not_qualified'
  end as status,
  cs.pending_count as pending_clients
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
  select count(*) filter (where s.status = 'approved')::integer as approved_count,
         count(*) filter (where s.status = 'pending')::integer  as pending_count
    from public.client_submissions s
   where s.employee_id = p.id
     and s.created_at >= p.intern_started_at
     and s.created_at <= w.ends_at
) cs
cross join lateral (
  select count(*)::integer as reminders_sent, max(n.created_at) as last_reminder_at
    from public.notifications n
   where n.user_id = p.id
     and n.kind = 'intern_reminder'
     and n.created_at >= p.intern_started_at
) r
where p.role::text = 'intern'
  and p.intern_started_at is not null;

-- Same as 20261204000500, except reminders also stop while a submission is pending.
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
  insert into public.notifications (user_id, kind, title, body, title_en, body_en, link, dedupe_key)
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
    format('Day %s/%s: no client yet', o.day, trial_days),
    format(
      'To continue the internship, you need to bring at least 1 client within %s days. %s %s left (deadline: %s).',
      trial_days,
      trial_days - o.day + 1,
      case when trial_days - o.day + 1 = 1 then 'day' else 'days' end,
      to_char(o.ends_at at time zone 'Asia/Tbilisi', 'DD.MM.YYYY HH24:MI')
    ),
    '/clients',
    format('intern-reminder:%s:%s', (extract(epoch from o.started_at) * 1000000)::bigint, o.day)
  from public.intern_overview o
  where o.status = 'active'
    and o.client_count = 0
    and o.pending_clients = 0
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

  return created;
end;
$$;

revoke execute on function public.run_intern_automation() from anon, public;
grant execute on function public.run_intern_automation() to authenticated;

-- -----------------------------------------------------------------------------
-- Realtime: dashboards refresh as soon as a client is submitted or reviewed.
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.client_submissions;
  end if;
end;
$$;
