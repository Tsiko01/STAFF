-- =============================================================================
-- LUMEN Staff Platform — English text for automated notifications
--
-- Notifications keep their Georgian title/body unchanged. This adds title_en /
-- body_en, which the app shows when it is in English (falling back to Georgian
-- when empty). run_intern_automation() and decide_intern() are re-created with
-- exactly the same logic; they now also fill in the English text.
-- Safe to run more than once.
-- =============================================================================

alter table public.notifications
  add column if not exists title_en text not null default '',
  add column if not exists body_en  text not null default '';

-- -----------------------------------------------------------------------------
-- English for notifications that already exist (Georgian columns untouched)
-- -----------------------------------------------------------------------------
update public.notifications n set
  title_en = format('Day %s/%s: no client yet', m.t[1], m.t[2]),
  body_en  = format(
    'To continue the internship, you need to bring at least 1 client within %s days. %s %s left (deadline: %s).',
    m.b[1], m.b[2], case when m.b[2] = '1' then 'day' else 'days' end, m.b[3]
  )
from (
  select id,
         regexp_match(title, '^დღე (\d+)/(\d+):') as t,
         regexp_match(body, '(\d+) დღეში .* დარჩენილია (\d+) დღე \(ვადა: ([^)]+)\)') as b
    from public.notifications
   where kind = 'intern_reminder' and title_en = ''
) m
where n.id = m.id and m.t is not null and m.b is not null;

update public.notifications n set
  title_en = 'Your internship has ended',
  body_en  = coalesce(
    (select format('You brought %s %s. An administrator will soon confirm that you stay on the team.',
                   x[1], case when x[1] = '1' then 'client' else 'clients' end)
       from regexp_match(n.body, '^თქვენ მოიყვანეთ (\d+) კლიენტი') as x
      where x is not null),
    'No client was recorded during this period. An administrator will make the final decision.'
  )
where n.kind = 'intern_expired' and n.title_en = '';

update public.notifications n set
  title_en = regexp_replace(n.title, ' — სტაჟირება დასრულდა$', ' — internship ended'),
  body_en  = coalesce(
    (select format('Brought %s %s — you can keep them on the team.',
                   x[1], case when x[1] = '1' then 'client' else 'clients' end)
       from regexp_match(n.body, '^მოიყვანა (\d+) კლიენტი') as x
      where x is not null),
    'Brought no clients — you can remove them from the team.'
  )
where n.kind = 'intern_decision_needed' and n.title_en = '' and n.title like '% — სტაჟირება დასრულდა';

update public.notifications set
  title_en = 'Congratulations! You''re staying on the LUMEN team',
  body_en  = 'Your internship was a success — you are now a staff member.'
where kind = 'intern_kept' and title_en = '';

-- -----------------------------------------------------------------------------
-- Automation: same logic as 20261204000300, plus English text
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
    '/internship',
    format('intern-reminder:%s:%s', (extract(epoch from o.started_at) * 1000000)::bigint, o.day)
  from public.intern_overview o
  where o.status = 'active'
    and o.client_count = 0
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
-- Admin decision: same logic as 20261204000300, plus English text.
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

  return new_role;
end;
$$;

revoke execute on function public.decide_intern(uuid, boolean) from anon, public;
grant execute on function public.decide_intern(uuid, boolean) to authenticated;
