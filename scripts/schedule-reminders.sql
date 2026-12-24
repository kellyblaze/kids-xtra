-- One-time setup: run in the Supabase SQL editor.
--
-- Mission reminders must be checked every few minutes, because each run only
-- sends reminders that fell due in the last 12 minutes (src/lib/reminders.ts).
--
-- BEFORE running this, store the same value as the CRON_SECRET setting in Vercel.
-- Run the line below on its own with the real value, and never commit it:
--
--   select vault.create_secret('PASTE_CRON_SECRET_HERE', 'cron_secret');

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Stops here with a clear message if the secret has not been stored.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'cron_secret') then
    raise exception 'Store cron_secret in Vault first (see the top of this script).';
  end if;
end $$;

-- Scheduling the same job name again replaces it, so this is safe to re-run.
select cron.schedule(
  'send-chore-reminders',
  '*/5 * * * *',
  $$
  select net.http_get(
    url := 'https://www.kidsxtra.cc/api/tasks/send-chore-reminders',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    timeout_milliseconds := 30000
  );
  $$
);

-- To check it after about 5 minutes (200 is good, 401 means the secrets differ):
--   select status_code, created from net._http_response order by created desc limit 3;
-- To turn it off:
--   select cron.unschedule('send-chore-reminders');
