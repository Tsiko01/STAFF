-- =============================================================================
-- Ads: partner ads shown inside the app (for now, PitchUp).
-- Every signed-in team member can read whether an ad is on; only admins can
-- switch it on or off (Admin Panel → Ads).
-- =============================================================================

create table if not exists public.site_ads (
  id         text primary key,
  enabled    boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null
);

drop trigger if exists site_ads_set_updated_at on public.site_ads;
create trigger site_ads_set_updated_at
  before update on public.site_ads
  for each row execute function public.set_updated_at();

-- Remember who flipped the switch.
create or replace function public.site_ads_set_updated_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists site_ads_set_updated_by on public.site_ads;
create trigger site_ads_set_updated_by
  before update on public.site_ads
  for each row execute function public.site_ads_set_updated_by();

alter table public.site_ads enable row level security;

drop policy if exists "site_ads: staff can read" on public.site_ads;
create policy "site_ads: staff can read" on public.site_ads
  for select to authenticated using ((select public.is_staff_member()));

drop policy if exists "site_ads: admins can update" on public.site_ads;
create policy "site_ads: admins can update" on public.site_ads
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Only the on/off switch can be changed from the app; ads are added here, in SQL.
revoke all on table public.site_ads from anon, authenticated;
grant select on table public.site_ads to authenticated;
grant update (enabled) on table public.site_ads to authenticated;

insert into public.site_ads (id, enabled) values ('pitchup', true)
on conflict (id) do nothing;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_ads'
     ) then
    alter publication supabase_realtime add table public.site_ads;
  end if;
end;
$$;
