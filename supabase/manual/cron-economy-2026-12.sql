-- НЕ міграція (pg_cron є лише в Supabase). Економія кредитів Netlify до 27.12.2026.
--
-- Кожен виклик за розкладом — це робота сервера Netlify, а кожна зміна каталогу —
-- перебудова сторінок. Free-план: 300 кредитів на місяць, 5 грудня лишилось 64.
--
-- Виконати ОДИН раз у Supabase → SQL Editor. Повторний запуск нічого не зламає.
-- Повернути як було (після 27.12, коли прийдуть нові кредити) — блок унизу.

-- Ranger і Atlantmarket — раз на 6 годин замість щогодини (рішення власниці 05.12:
-- залишок на сайті може відставати до 6 год, замовлення однаково підтверджуються вручну)
select cron.schedule('suppliers-ranger', '7 */6 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Ranger') $$);
select cron.schedule('suppliers-atlantmarket', '9 */6 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Atlantmarket') $$);

-- Копіювання фото постачальників — на паузу: ~2 товари за запуск, а фото й так
-- показуються з сайтів постачальників
select cron.unschedule('supplier-photos') where exists (select 1 from cron.job where jobname = 'supplier-photos');

-- Перевірка:
--   select jobname, schedule, active from cron.job order by jobname;

-- ===== Повернути щогодинний розклад (після 27.12) =====
-- select cron.schedule('suppliers-ranger', '7 * * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Ranger') $$);
-- select cron.schedule('suppliers-atlantmarket', '9 * * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Atlantmarket') $$);
-- select cron.schedule('supplier-photos', '12 * * * *', $$ select public.call_site('/api/cron/suppliers?photos=1') $$);
