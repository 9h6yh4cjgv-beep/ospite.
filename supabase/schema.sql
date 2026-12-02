-- Ospite · schema del database (Supabase / Postgres)
-- Esegui tutto questo file in Supabase → SQL Editor → New query → Run.
-- Ogni locale ha lingua, valuta e fuso orario suoi: un nuovo paese è un'impostazione.

create extension if not exists "pgcrypto";

-- ───────────── Locali ─────────────
create table if not exists restaurants (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid references auth.users(id) on delete set null,
  slug            text unique not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  name            text not null,
  description     text default '',
  address         text default '',
  phone           text default '',
  notify_email    text not null,                -- dove arrivano gli avvisi al ristoratore
  locale          text not null default 'it',   -- 'it' | 'en' (altre lingue in futuro)
  currency        text not null default 'GBP',  -- codice ISO: GBP, EUR, ...
  timezone        text not null default 'Europe/London',
  -- orari: { "mon": [], "tue": [{"open":"12:00","close":"14:30"},{"open":"19:00","close":"22:30"}], ... }
  opening_hours   jsonb not null default '{}'::jsonb,
  seats_per_slot  int  not null default 40,     -- coperti accettati per fascia oraria
  slot_minutes    int  not null default 30,
  max_party_size  int  not null default 50,
  extra_info      text default '',              -- menu, allergie, parcheggio, ecc. (lo legge l'agente)
  assistant_tone  text default 'cordiale e professionale',
  monthly_message_limit int not null default 2000, -- tetto di spesa AI per locale
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

-- ───────────── Pacchetti (eventi, gruppi) ─────────────
create table if not exists packages (
  id              uuid primary key default gen_random_uuid(),
  restaurant_id   uuid not null references restaurants(id) on delete cascade,
  name            text not null,
  description     text default '',
  price_per_person numeric(10,2) not null,
  min_guests      int not null default 1,
  max_guests      int,
  active          boolean not null default true,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now()
);

-- ───────────── Richieste (tavoli ed eventi) ─────────────
create table if not exists requests (
  id              uuid primary key default gen_random_uuid(),
  restaurant_id   uuid not null references restaurants(id) on delete cascade,
  kind            text not null check (kind in ('table','event')),
  status          text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled')),
  date            date not null,                -- data locale del ristorante
  time            text not null check (time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  party_size      int  not null check (party_size > 0),
  customer_name   text not null,
  customer_email  text not null,
  customer_phone  text default '',
  package_id      uuid references packages(id) on delete set null,
  estimated_total numeric(10,2),
  notes           text default '',
  owner_message   text default '',              -- messaggio del ristoratore alla conferma/rifiuto
  language        text default 'it',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists requests_restaurant_date on requests(restaurant_id, date);

-- ───────────── Uso dell'AI (per il tetto mensile) ─────────────
create table if not exists usage_monthly (
  restaurant_id   uuid not null references restaurants(id) on delete cascade,
  month           text not null,                -- 'YYYY-MM'
  messages        int  not null default 0,
  primary key (restaurant_id, month)
);

create or replace function increment_usage(p_restaurant uuid, p_month text)
returns int language sql as $$
  insert into usage_monthly(restaurant_id, month, messages) values (p_restaurant, p_month, 1)
  on conflict (restaurant_id, month) do update set messages = usage_monthly.messages + 1
  returning messages;
$$;

-- ───────────── Sicurezza ─────────────
-- Nessun accesso diretto dal browser: tutto passa dalle API del server (chiave service role).
alter table restaurants   enable row level security;
alter table packages      enable row level security;
alter table requests      enable row level security;
alter table usage_monthly enable row level security;

-- ───────────── Locale di prova ─────────────
-- Dopo il primo accesso alla dashboard, collega il tuo utente:
--   update restaurants set owner_id = (select id from auth.users where email = 'TUA@EMAIL') where slug = 'la-corte';
insert into restaurants (slug, name, description, address, notify_email, locale, currency, timezone, opening_hours, extra_info)
values (
  'la-corte', 'La Corte', 'Cucina italiana, ingredienti di stagione e uno spazio per le occasioni da ricordare.',
  'Via del Giardino 12', 'tua@email.com', 'it', 'GBP', 'Europe/London',
  '{"mon":[],"tue":[{"open":"12:00","close":"14:30"},{"open":"19:00","close":"22:30"}],"wed":[{"open":"12:00","close":"14:30"},{"open":"19:00","close":"22:30"}],"thu":[{"open":"12:00","close":"14:30"},{"open":"19:00","close":"22:30"}],"fri":[{"open":"12:00","close":"14:30"},{"open":"19:00","close":"22:30"}],"sat":[{"open":"12:00","close":"14:30"},{"open":"19:00","close":"22:30"}],"sun":[{"open":"12:00","close":"14:30"},{"open":"19:00","close":"22:30"}]}',
  'Menu vegetariano disponibile. Giardino esterno. Gruppi fino a 50 persone. Le allergie vanno sempre confermate con il personale.'
) on conflict (slug) do nothing;

insert into packages (restaurant_id, name, description, price_per_person, min_guests, sort_order)
select id, p.name, p.description, p.price, p.min_g, p.ord from restaurants,
  (values ('Aperitivo', 'Stuzzichini, un drink a testa', 25.00, 8, 1),
          ('Pizza party', 'Pizza a scelta, bibita e dolce', 28.00, 8, 2),
          ('Convivio', 'Antipasto, primo, secondo, dolce', 40.00, 8, 3)) as p(name, description, price, min_g, ord)
where slug = 'la-corte' and not exists (select 1 from packages where restaurant_id = restaurants.id);

-- ═════════════ v11: sito del ristorante e richieste demo ═════════════
alter table restaurants add column if not exists tagline     text default '';
alter table restaurants add column if not exists about       text default '';
alter table restaurants add column if not exists brand_color text default '#e7a51d';  -- colore principale del sito
alter table restaurants add column if not exists hero_image  text;                    -- URL di una foto vera; se vuoto, il sito disegna la tavola
alter table restaurants add column if not exists email       text default '';         -- email pubblica del locale
-- menu: [{ "category": "Primi", "items": [{ "name": "...", "description": "...", "price": 13, "vegetarian": true }] }]
alter table restaurants add column if not exists menu        jsonb not null default '[]'::jsonb;

create table if not exists leads (
  id              uuid primary key default gen_random_uuid(),
  restaurant_name text not null,
  city            text not null,
  email           text not null,
  source          text default 'home',
  status          text not null default 'new' check (status in ('new','contacted','demo_sent','won','lost')),
  notes           text default '',
  created_at      timestamptz not null default now()
);
alter table leads enable row level security;

update restaurants set
  tagline = 'Cucina di casa dal 1998. Pasta tirata a mano ogni mattina, sugo che cuoce tre ore, il tiramisù della nonna.',
  brand_color = '#e7a51d',
  menu = '[
    {"category":"Antipasti","items":[
      {"name":"Bruschetta al pomodoro","description":"Pane casereccio, pomodorini, basilico","price":7,"vegetarian":true},
      {"name":"Burrata e alici","description":"Burrata pugliese, alici, pane tostato","price":12},
      {"name":"Arancini al ragù","description":"Tre, con salsa di pomodoro","price":9}]},
    {"category":"Primi","items":[
      {"name":"Spaghetti al pomodoro","description":"San Marzano e basilico","price":13,"vegetarian":true},
      {"name":"Tagliatelle al ragù","description":"Pasta all''uovo tirata a mano, ragù di tre ore","price":16},
      {"name":"Cacio e pepe","description":"Tonnarelli, pecorino romano, pepe nero","price":14,"vegetarian":true}]},
    {"category":"Secondi","items":[
      {"name":"Saltimbocca alla romana","description":"Vitello, prosciutto, salvia, patate al forno","price":21},
      {"name":"Melanzane alla parmigiana","description":"Al forno, con insalata","price":17,"vegetarian":true},
      {"name":"Branzino al forno","description":"Con patate, olive e capperi","price":24}]},
    {"category":"Dolci","items":[
      {"name":"Tiramisù della nonna","description":"Fatto ogni mattina","price":7,"vegetarian":true},
      {"name":"Panna cotta","description":"Ai frutti di bosco","price":6,"vegetarian":true},
      {"name":"Cannolo siciliano","description":"Ricotta e pistacchio","price":7,"vegetarian":true}]}
  ]'::jsonb
where slug = 'la-corte' and menu = '[]'::jsonb;

-- ═════════════ Riferimento visibile e reinvii ═════════════
-- reference: codice breve che il cliente vede in chat e nelle email (es. OSP-7K3Q9M).
-- dedupe_key: impronta di locale+email+data+ora+persone; un reinvio identico ritrova lo stesso record.
alter table requests add column if not exists reference  text;
alter table requests add column if not exists dedupe_key text;
-- Righe esistenti: riferimento ricavato dall'id (stesso formato, alfabeto non garantito ma unico).
update requests set reference = 'OSP-' || upper(substr(replace(id::text, '-', ''), 1, 8))
where reference is null;
create unique index if not exists requests_reference_key on requests(reference);
-- Una sola richiesta attiva (in attesa o confermata) per impronta: i reinvii non creano doppioni.
-- Dopo rifiuto o annullamento lo stesso cliente può inviare di nuovo la stessa richiesta.
create unique index if not exists requests_active_dedupe
  on requests(restaurant_id, dedupe_key)
  where dedupe_key is not null and status in ('pending', 'confirmed');
