-- =====================================================================
--  Категорії в базі — щоб додавати й редагувати їх в адмін-панелі
--
--  Раніше 21 категорія була записана в коді, а товари могли мати лише одну з них
--  (обмеження products_category_check). Тепер:
--  - таблиця categories: назва, заголовок і опис сторінки, фото, порядок,
--    «на головній», «прихована»;
--  - товар посилається на категорію (зовнішній ключ): категорію з товарами
--    не видалити, доки товари не перенесено в іншу.
--
--  image = null — фото з коду сайту (для 21 початкової категорії).
--  Фото завантажуються в адмін-панелі: «Категорії».
--
--  Як запустити: Supabase → SQL Editor → New query → вставити весь файл → Run.
--  Повторний запуск нічого не ламає.
-- =====================================================================

begin;

create table if not exists public.categories (
  slug       text primary key
               check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 40),
  name       text not null check (length(btrim(name)) between 1 and 60),
  title      text not null default '' check (length(title) <= 120),
  subtitle   text not null default '' check (length(subtitle) <= 300),
  image      text check (image is null or image like 'https://%' or image like '/api/uploads/%'),
  position   integer not null default 100,
  featured   boolean not null default false,
  hidden     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 21 початкова категорія (назви й тексти — як були в коді; фото лишаються в коді)
insert into public.categories (slug, name, title, subtitle, position, featured) values
  ('tents',         'Намети',                  'Намети для всієї родини',       'Обирайте комфортне житло для ваших мандрівок.', 1, true),
  ('backpacks',     'Рюкзаки',                 'Туристичні рюкзаки',            'Від легких штурмових до місткових експедиційних.', 2, true),
  ('sleeping-bags', 'Спальники',               'Спальні мішки',                 'Теплий сон у будь-яку пору року.', 3, true),
  ('cookware',      'Туристичний посуд',       'Туристичний посуд',             'Пальники, казанки та чашки для смачних привалів.', 4, true),
  ('furniture',     'Кемпінгові меблі',        'Кемпінгові меблі',              'Крісла, столи та стільці — затишок навіть у лісі.', 5, false),
  ('lighting',      'Освітлення та ліхтарі',   'Освітлення та ліхтарі',         'Налобні ліхтарі, кемпінгові лампи та гірлянди.', 6, false),
  ('grills',        'Мангали та гриль',        'Мангали та гриль',              'Усе для пікніка та смаженого на вогні.', 7, false),
  ('hammocks',      'Гамаки',                  'Гамаки',                        'Найкращий спосіб відпочити між соснами.', 8, false),
  ('accessories',   'Аксесуари',               'Туристичні аксесуари',          'Корисні дрібниці, без яких не обійтися в поході.', 9, false),
  ('picnic',        'Пікнік і термосумки',     'Пікнік і термосумки',           'Набори для пікніка, термосумки й автохолодильники.', 10, false),
  ('thermos',       'Термоси й термокухлі',    'Термоси й термокухлі',          'Гарячий чай і теплий обід у будь-якій мандрівці.', 11, false),
  ('clothing',      'Термобілизна й одяг',     'Термобілизна й одяг',           'Тепло й сухо — навіть у прохолодну ніч.', 12, false),
  ('tactical',      'Тактичне спорядження',    'Тактичне спорядження',          'Підсумки, розвантаження, головні убори й аксесуари.', 13, false),
  ('fishing',       'Рибалка',                 'Рибалка',                       'Вудки, підставки та все для риболовлі.', 14, false),
  ('electronics',   'Рації та електроніка',    'Рації та електроніка',          'Рації, генератори й техніка для відпочинку.', 15, false),
  ('burners',       'Пальники та обладнання',  'Пальники та газове обладнання', 'Газові й мультипаливні пальники, плитки, балони й аксесуари.', 16, false),
  ('knives',        'Ножі',                    'Ножі',                          'Складані, туристичні й мисливські ножі та аксесуари до них.', 17, false),
  ('sharpeners',    'Точильні системи',        'Точильні системи',              'Ручні й електричні точила, камені та абразиви.', 18, false),
  ('multitools',    'Мультитули',              'Мультитули',                    'Плоскогубці, ніж і викрутки — в одному інструменті.', 19, false),
  ('tools',         'Інструменти',             'Інструменти',                   'Лопати, сокири й інструменти для табору та саду.', 20, false),
  ('lubricants',    'Масла і мастила',         'Масла і мастила',               'Мастила й засоби від іржі для спорядження, зброї та велосипеда.', 21, false)
on conflict (slug) do nothing;

-- Товар — лише в наявній категорії (замість фіксованого списку в обмеженні)
alter table public.products drop constraint if exists products_category_check;
alter table public.products drop constraint if exists products_category_fkey;
alter table public.products
  add constraint products_category_fkey foreign key (category)
    references public.categories (slug) on update cascade on delete restrict;

-- Як і решта таблиць: лише для сервера сайту, не для публічного API Supabase
alter table public.categories enable row level security;
revoke all on public.categories from anon, authenticated;

commit;
