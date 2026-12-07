-- НЕ міграція (pg_cron є лише в Supabase). Крайня економія кредитів Netlify до 27.12.2026.
--
-- 07.12 лишилось 24 кредити. Кожне оновлення постачальника, у якого щось змінилось,
-- позначає застарілими ВСІ сторінки сайту — і кожна наступна сторінка, яку відкриває
-- відвідувач чи пошуковий робот, збирається наново (це й коштує кредити).
-- Тому всі постачальники — раз на добу, вночі за Києвом, один за одним.
--
-- Виконати ОДИН раз у Supabase → SQL Editor. Повторний запуск нічого не зламає.
-- Повернути після 27.12 — блок унизу.

select cron.schedule('suppliers-ranger', '7 0 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Ranger') $$);
select cron.schedule('suppliers-atlantmarket', '9 0 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Atlantmarket') $$);
select cron.schedule('suppliers-vitan', '12 0 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Vitan') $$);
select cron.schedule('suppliers-mangalzavod', '15 0 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Mangalzavod') $$);
-- (0:07–0:15 UTC = 2:07–2:15 за Києвом)

-- Перевірка:
--   select jobname, schedule, active from cron.job order by jobname;

-- ===== Повернути після 27.12 =====
-- select cron.schedule('suppliers-ranger', '7 */6 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Ranger') $$);
-- select cron.schedule('suppliers-atlantmarket', '9 */6 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Atlantmarket') $$);
-- select cron.schedule('suppliers-vitan', '17 */6 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Vitan') $$);
-- select cron.schedule('suppliers-mangalzavod', '22 */12 * * *', $$ select public.call_site('/api/cron/suppliers?supplier=Mangalzavod') $$);
