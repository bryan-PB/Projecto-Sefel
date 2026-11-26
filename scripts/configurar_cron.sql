-- EJEMPLO: ejecutar MANUALMENTE en SQL Editor después de activar Supabase Cron (pg_cron), Vault y pg_net.
-- NO ejecutes este archivo sin reemplazar los valores de ejemplo.
-- Guarda la URL y el secreto de la función en Vault (no en código del frontend).
-- Revisa primero si hay secretos con estos nombres para no duplicarlos.
select vault.create_secret('https://TU_PROJECT_REF.supabase.co/functions/v1/mail-worker','sefel_mail_url');
select vault.create_secret('REEMPLAZAR_CON_MAIL_DISPATCH_SECRET','sefel_mail_dispatch_secret');

-- El cron se ejecuta cada 1 minuto. Evita reintentos manuales concurrentes.
select cron.schedule('sefel-mail-cada-1-minuto','* * * * *', $job$
 select net.http_post(
   url := (select decrypted_secret from vault.decrypted_secrets where name='sefel_mail_url'),
   headers := jsonb_build_object(
     'Content-Type','application/json',
     'x-internal-secret',(select decrypted_secret from vault.decrypted_secrets where name='sefel_mail_dispatch_secret')
   ),
   body := '{}'::jsonb
 );
$job$);

-- Verificación: select jobid,jobname,schedule,active from cron.job;
-- Pausar: select cron.unschedule('sefel-mail-cada-1-minuto');
