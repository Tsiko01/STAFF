# Automated email (7-day internship + monthly employee targets)

Migration `20261206000000_email_automation.sql` decides **who gets which email and when**,
keeps the internship history (`public.internships`) and the monthly targets
(`public.employee_monthly_performance`), and stores every email in
`public.email_notifications` (outbox + delivery log). The Edge Function
`send-email-notifications` delivers the emails through **Resend**.

```
existing pg_cron job 'lumen-intern-automation' (*/15, unchanged)
  └─ public.run_intern_automation()          in-app reminders (as before)
       ├─ run_lumen_tracking()                internships -> awaiting_decision, months -> missed / new month
       └─ run_email_automation()              (only when run by cron, each step in its own exception block)
            ├─ enqueue_email_notifications()  idempotent: idempotency_key is unique
            └─ dispatch_email_notifications() pg_net POST ─► Edge Function
                                                             ├─ claim_email_notifications()
                                                             ├─ Resend API (Idempotency-Key = row id)
                                                             └─ complete_email_notification()
```

| Email (Georgian) | Who | When | Stops when |
|---|---|---|---|
| სტაჟირება: დარჩენილია N დღე | interns | every 24 h from the start: day 1 "6 days" … day 6 "1 day" | decision made, role changed, or 7 days over |
| სტაჟირების ბოლო დღე | interns | day 7 | — |
| სტაჟიორი ელოდება გადაწყვეტილებას | every admin | once, when the 7 days end without a decision | decision made |
| გილოცავთ! / სტაჟირების შედეგი | the intern | once, when an admin approves / rejects | — |
| ყოველთვიური მიზანი: X / 5 | role `staff` | every 7 days in the calendar month (first: 1st, 10:00 Tbilisi) | 5 approved clients this month |
| გილოცავთ! მიზანი შესრულებულია | role `staff` | once, the moment the 5th client is approved | — (new month starts fresh) |

Nothing is hired or rejected automatically. Status `sent` is set only after Resend accepted the
email. Out-of-date emails are `skipped`, never sent late. Failures are retried (5 attempts,
back-off 5/10/20/40 min); 4xx errors other than 408/409/429 are permanent. Admins can
retry failed emails on Admin panel → ელფოსტა.

## Secrets

None of these may appear in `.env`, `VITE_*` variables or frontend code.

| Name | Where | Required | Value |
|---|---|---|---|
| `RESEND_API_KEY` | Edge Function secret | yes | Resend API key (`re_…`) |
| `EMAIL_FROM` | Edge Function secret | yes | Sender on a domain verified in Resend, e.g. `LUMEN <team@your-domain.ge>` |
| `EMAIL_CRON_SECRET` | Edge Function secret | yes | Long random string (`openssl rand -hex 32`) |
| `APP_URL` | Edge Function secret | recommended | Public URL of the app, for the button in the email |
| `EMAIL_REPLY_TO` | Edge Function secret | no | Reply-to address |
| `lumen_project_url` | Supabase Vault | yes | `https://<project-ref>.supabase.co` |
| `lumen_email_cron_secret` | Supabase Vault | yes | Same value as `EMAIL_CRON_SECRET` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | provided by Supabase | automatic | Never set them yourself |
| `RESEND_API_URL` | — | no | Local testing only; leave unset in production |

## One-time setup

Until these steps are done, emails are **queued (pending) and visible to admins, but not sent**.

1. **Resend**: create an account, verify your sending domain, create an API key.
2. **Edge Function secrets and deploy**:

   ```sh
   npx supabase secrets set RESEND_API_KEY=re_xxx EMAIL_FROM="LUMEN <team@your-domain.ge>" EMAIL_CRON_SECRET=<random> APP_URL=https://<app-url>
   npx supabase functions deploy send-email-notifications --no-verify-jwt
   ```

3. **Vault secrets** (SQL editor):

   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co', 'lumen_project_url');
   select vault.create_secret('<same value as EMAIL_CRON_SECRET>', 'lumen_email_cron_secret');
   ```

## Checking it

```sql
select created_at, email_type, recipient_email, status, retry_count, error_message
  from public.email_notifications order by created_at desc limit 20;
select user_id, started_at, ends_at, status, decision, decided_at from public.internships order by started_at desc;
select employee_id, month_start, qualified_clients, status, next_reminder_at from public.employee_monthly_performance order by month_start desc;
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
select status_code, content, created from net._http_response order by created desc limit 5;
```
