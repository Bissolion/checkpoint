-- Checkpoint — extras opcionais. Rode cada bloco no SQL Editor depois de trocar os valores.

-- ------------------------------------------------------------------
-- 1) DISCORD: posta no canal quando alguém termina um jogo ou escreve review
--    Discord → Configurações do servidor → Integrações → Webhooks → Novo webhook → Copiar URL
-- ------------------------------------------------------------------
insert into private.settings (key, value) values
  ('discord_webhook', 'COLE_AQUI_A_URL_DO_WEBHOOK'),
  ('site_url',        'https://SEU-SITE.netlify.app')
on conflict (key) do update set value = excluded.value;

-- Para desligar: delete from private.settings where key = 'discord_webhook';


-- ------------------------------------------------------------------
-- 2) SINCRONIZAÇÃO DIÁRIA DA STEAM (horas, wishlist, promoções)
--    a) Em Edge Functions → Secrets, crie CRON_SECRET com uma senha longa qualquer.
--    b) Troque SEU-PROJETO e A_MESMA_SENHA abaixo e rode.
--    Roda todo dia às 6h da manhã (horário de Brasília = 09:00 UTC).
-- ------------------------------------------------------------------
create extension if not exists pg_cron;

select cron.schedule(
  'checkpoint-steam-diario',
  '0 9 * * *',
  $$
  select net.http_post(
    url     := 'https://SEU-PROJETO.supabase.co/functions/v1/steam',
    headers := '{"Content-Type": "application/json", "x-cron-secret": "A_MESMA_SENHA"}'::jsonb,
    body    := '{"action": "sync_all"}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);

-- Para ver se rodou:   select * from cron.job_run_details order by start_time desc limit 5;
-- Para desligar:       select cron.unschedule('checkpoint-steam-diario');
