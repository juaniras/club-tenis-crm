-- Club de Tenis CRM · database schema (Postgres / Supabase). All data is invented.
-- See docs/data-model.md for the reasoning. It can be run several times: it drops and recreates the tables.
--
-- To rebuild the whole database from scratch, in this order:
--   1. this file                                   (tables; includes what migration 002 adds)
--   2. supabase/migrations/003_derived_attributes.sql   (view contact_overview: lifecycle + recency/frequency/value)
--   3. supabase/migrations/005_data_quality.sql         (view data_quality: the six quality figures)
--   4. npm run data:load      (raw CSVs -> source_* tables)
--   5. npm run data:resolve   (identity resolution -> contact, links, interactions, review queue)
--   6. node --env-file=.env.local scripts/seed-segments.mjs   (the two saved segments; see migration 004)
-- Migrations 002 and 004 are kept as a history of how the database evolved.

drop table if exists segment cascade;
drop table if exists review_queue cascade;
drop table if exists interaction cascade;
drop table if exists contact_source_link cascade;
drop table if exists source_classes cascade;
drop table if exists source_shop cascade;
drop table if exists source_bookings cascade;
drop table if exists contact cascade;

-- ============================================================
-- 1. LA PERSONA · una fila por humano, cliente o prospecto
--    contact_id lo mintea el CRM; ningún dato de origen es clave primaria.
-- ============================================================
create table contact (
  contact_id        bigserial primary key,
  email_norm        text,                 -- atributo de búsqueda, NO clave (ver índice único parcial abajo)
  phone_norm        text,
  first_name        text,
  last_name         text,
  city              text,
  -- (no lifecycle_stage column: the stage is DERIVED in the view contact_overview, migration 003)
  consent_marketing boolean not null default false,
  consent_source    text,
  consent_date      date,
  playing_level     text,                 -- capa tenis: nivel de juego
  shared_email      boolean not null default false,  -- el email lo comparten varias personas (familia)
  needs_review      boolean not null default false,  -- fusionado con confianza media (pase 3): revisar
  merged_into       bigint references contact(contact_id), -- rastro del ID "muerto"
  created_at        timestamptz not null default now()
);
create index contact_phone_idx on contact(phone_norm);
-- Un email = un contacto vivo, SALVO los marcados como email compartido (familias): un UNIQUE normal
-- los prohibiría. Así la base de datos garantiza la regla en todo lo que no es el caso familiar.
create unique index contact_email_unique on contact(email_norm)
  where shared_email = false and merged_into is null;

-- ============================================================
-- 2. FUENTES CRUDAS · tal como llegan, sin limpiar ni apuntar a contact
-- ============================================================
-- Cada tabla de origen tiene una clave interna (src_row_id) porque el ID de origen
-- puede venir REPETIDO (filas duplicadas exactas) y las fuentes no se limpian.
-- Todo se guarda como texto crudo, tal como llegó; se parsea al normalizar.
create table source_bookings (          -- web de reservas de pista
  src_row_id       bigserial primary key,
  booking_id       text,
  player_name      text,
  email            text,
  phone            text,
  city             text,
  court            text,
  booked_at        text,                  -- crudo, formato yyyy-mm-dd hh:mm
  price_eur        text,
  marketing_optin  text                   -- 'yes' | 'no' | '' (no preguntado)
);

create table source_shop (               -- tienda / cafetería del club (sin nombre ni teléfono)
  src_row_id      bigserial primary key,
  ticket_id       text,
  customer_email  text,
  sold_at         text,                   -- crudo, formato dd/mm/yyyy
  product         text,
  amount_eur      text
);

create table source_classes (            -- inscripciones a clases (SIN email)
  src_row_id       bigserial primary key,
  signup_id        text,
  full_name        text,
  mobile           text,
  city             text,
  level            text,
  plan             text,                  -- 'prueba' (gratis) | 'mensual' | 'trimestral'
  signed_up_on     text,                  -- crudo, formato yyyy-mm-dd
  amount_eur       text,
  marketing_optin  text
);

-- ============================================================
-- 3. TABLA DE ENLACE · qué fila de origen se convirtió en qué persona y por qué regla
--    Una fila de origen resuelve como mucho a un contacto (unique).
-- ============================================================
create table contact_source_link (
  link_id        bigserial primary key,
  contact_id     bigint not null references contact(contact_id),
  source_name    text not null check (source_name in ('bookings','shop','classes')),
  source_row_id  text not null,           -- = src_row_id de la tabla de origen
  match_method   text not null,           -- p.ej. 'pass1_email', 'pass2_phone', 'pass3_phone_flag', 'pass5_unique'
  match_score    numeric,
  unique (source_name, source_row_id)
);
create index link_contact_idx on contact_source_link(contact_id);

-- ============================================================
-- 4. LO QUE PASA · interacciones con fecha, de cualquier fuente
-- ============================================================
create table interaction (
  interaction_id  bigserial primary key,
  contact_id      bigint not null references contact(contact_id),
  occurred_at     timestamptz not null,
  type            text not null check (type in ('booking','purchase','class_signup')),
  amount_eur      numeric,
  channel         text,
  source_name     text,
  source_row_id   text,
  unique (source_name, source_row_id)
);
create index interaction_contact_idx on interaction(contact_id, occurred_at desc);

-- ============================================================
-- 5. COLA DE REVISIÓN · pares de baja confianza que NO se fusionan
-- ============================================================
create table review_queue (
  review_id       bigserial primary key,
  contact_id_a    bigint not null references contact(contact_id),
  contact_id_b    bigint not null references contact(contact_id),
  reason          text not null,
  status          text not null default 'pending'
                  check (status in ('pending','merged','rejected')),
  created_at      timestamptz not null default now(),
  unique (contact_id_a, contact_id_b)
);

-- ============================================================
-- 6. SEGMENTOS · se guarda la DEFINICIÓN (JSON), nunca las filas
-- ============================================================
create table segment (
  segment_id   bigserial primary key,
  name         text not null,
  description  text,
  criteria     jsonb not null,
  created_at   timestamptz not null default now()
);

-- ============================================================
-- SEGURIDAD · RLS activado y SIN políticas: la clave pública (anon) no lee nada.
-- La app lee desde el servidor con la service role key, que ignora RLS.
-- ============================================================
alter table contact             enable row level security;
alter table source_bookings     enable row level security;
alter table source_shop         enable row level security;
alter table source_classes      enable row level security;
alter table contact_source_link enable row level security;
alter table interaction         enable row level security;
alter table review_queue        enable row level security;
alter table segment             enable row level security;
