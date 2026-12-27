-- НЕ міграція (pg_cron є лише в Supabase). Розклад з 27.12.2026 — режим «Оновити сайт кнопкою».
--
-- Тепер оновлення постачальника НЕ перебудовує сайт: нові ціни й залишки одразу в базі
-- (кошик і оформлення замовлення беруть їх звідти), а сторінки сайту оновлюються ОДИН раз
-- уночі (/api/cron/publish) або кнопкою «Оновити сайт» в адмінці. Тому постачальників
-- знову можна оновлювати частіше — це кілька секунд роботи сервера, а не перебудова сайту.
--
-- Виконати ОДИН раз у Supabase → SQL Editor. Повторний запуск нічого не зламає
-- (cron.schedule з тією самою назвою замінює завдання).

-- Ranger і Atlantmarket — раз на 6 годин (у них часто лишається 1–2 шт.)
select cron.schedule('suppliers-ranger', '7 */6 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Ranger') $$);
select cron.schedule('suppliers-atlantmarket', '9 */6 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Atlantmarket') $$);
-- Vitan і Mangalzavod — раз на добу вночі
select cron.schedule('suppliers-vitan', '12 0 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Vitan') $$);
select cron.schedule('suppliers-mangalzavod', '15 0 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Mangalzavod') $$);
-- Фото постачальників у наше сховище — дві порції вночі
select cron.schedule('supplier-photos', '18 0 * * *', $$ select public.call_site('/api/cron/suppliers?photos=1') $$);
select cron.schedule('supplier-photos-2', '20 0 * * *', $$ select public.call_site('/api/cron/suppliers?photos=1') $$);
-- Показати покупцям усі зміни за добу — ОДИН раз, після постачальників
-- (0:25 UTC = 2:25 за Києвом; якщо змін не було — нічого не робить)
select cron.schedule('site-publish-nightly', '25 0 * * *', $$ select public.call_site('/api/cron/publish') $$);

-- Перевірка:
--   select jobname, schedule, active from cron.job order by jobname;
-- Результати останніх запусків:
--   select j.jobname, d.status, d.start_time from cron.job_run_details d join cron.job j using (jobid)
--   order by d.start_time desc limit 20;
