-- =====================================================================
--  1. Акція «безкоштовна доставка від 5000 ₴» (03.12.2026 – 03.01.2027):
--     позначка в замовленні — доставку сплачує магазин.
--  2. Налаштування сайту, які змінюються в адмін-панелі (поки що — фонове
--     фото головної сторінки: адмінка → «Головна сторінка»).
--
--  До запуску сайт працює як і раніше: замовлення оформлюються (без позначки
--  акції в адмінці), на головній — стандартне фото.
--
--  Як запустити: Supabase → SQL Editor → New query → вставити весь файл → Run.
--  Повторний запуск нічого не ламає.
-- =====================================================================

begin;

alter table public.orders add column if not exists free_shipping boolean not null default false;

create table if not exists public.site_settings (
  key        text primary key check (key ~ '^[a-z0-9_]{1,60}$'),
  value      text not null check (length(value) <= 2000),
  updated_at timestamptz not null default now()
);

-- Як і решта таблиць: лише для сервера сайту, не для публічного API Supabase
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;

commit;
