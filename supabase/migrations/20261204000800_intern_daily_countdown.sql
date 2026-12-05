-- =============================================================================
-- LUMEN Staff Platform — daily countdown reminder for interns
-- =============================================================================
-- Every intern now gets one reminder on each day of the 7-day trial, telling
-- them how much time is left. Before, the reminder was only sent while the
-- intern had no client. The text depends on where they stand:
--   * no client yet            -> bring at least 1 client before the deadline
--   * a client awaiting review -> it counts once an administrator approves it
--   * requirement met          -> keep going
--
-- Only interns receive it (never admins). Same kind ('intern_reminder') and
-- the same once-per-trial-day dedupe key, so nothing is sent twice and the
-- admin's "Reminders" column keeps working. Steps 2 and 3 (trial-ended notices)
-- are unchanged from 20261204000700.
-- Requires 20261204000700. Safe to run more than once.
-- =============================================================================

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
    -- Time left rounded to the hour, e.g. "6 days 23 hours", "5 days".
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

  return created;
end;
$$;

revoke execute on function public.run_intern_automation() from anon, public;
grant execute on function public.run_intern_automation() to authenticated;
