-- =============================================================================
-- Make someone a LUMEN administrator.
-- Run this in the Supabase Dashboard → SQL Editor (it runs with owner rights;
-- the website itself can never write to this table).
--
-- Works both before and after that person first signs in with Google:
--   * before: they become admin the moment their account is created
--   * after:  their existing account is promoted immediately
-- =============================================================================

insert into public.admin_bootstrap (email)
values (lower('bacho.tsiklauri2009@gmail.com'))
on conflict (email) do nothing;

-- Check the result (after the person has signed in at least once):
-- select email, role from public.profiles order by created_at;
