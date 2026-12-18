-- Hatırlatıcı zamanlayıcısı: her 5 dakikada bir reminders fonksiyonunu çağırır.
-- PROJE_REF yerine kendi proje kimliğini yaz (Project URL'deki https://PROJE_REF.supabase.co kısmı).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('glowup-reminders') where exists (select 1 from cron.job where jobname = 'glowup-reminders');
select cron.schedule(
  'glowup-reminders',
  '*/5 * * * *',
  $$ select net.http_post(
       url := 'https://PROJE_REF.supabase.co/functions/v1/reminders',
       headers := '{"Content-Type": "application/json"}'::jsonb,
       body := '{}'::jsonb
     ); $$
);
