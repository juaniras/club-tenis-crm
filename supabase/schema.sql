-- Club de tenis CRM · esquema de base de datos (Postgres / Supabase)
-- Datos 100 % inventados. Ver docs/data-model.md para el razonamiento.
-- Se puede ejecutar varias veces: borra y recrea las tablas.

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
  email_norm        text unique,          -- atributo de búsqueda, NO clave
  phone_norm        text,
  first_name        text,
  last_name         text,
  city              text,
  lifecycle_stage   text not null default 'prospect'
                    check (lifecycle_stage in ('prospect','customer','repeat','lapsed')),
  consent_marketing boolean not null default false,
  consent_source    text,
  consent_date      date,
  playing_level     text,                 -- capa tenis: nivel de juego
  merged_into       bigint references contact(contact_id), -- rastro del ID "muerto"
  created_at        timestamptz not null default now()
);
create index contact_phone_idx on contact(phone_norm);

-- ============================================================
-- 2. FUENTES CRUDAS · tal como llegan, sin limpiar ni apuntar a contact
-- ============================================================
create table source_bookings (          -- web de reservas de pista
  booking_id   text primary key,
  player_name  text,
  email        text,
  phone        text,
  court        text,
  booked_at    text,                      -- texto crudo (formato yyyy-mm-dd)
  price_eur    text
);

create table source_shop (               -- tienda / cafetería del club (sin nombre ni teléfono)
  ticket_id       text primary key,
  customer_email  text,
  sold_at         text,                   -- texto crudo (formato dd/mm/yyyy)
  product         text,
  amount_eur      text
);

create table source_classes (            -- inscripciones a clases (SIN email)
  signup_id      text primary key,
  full_name      text,
  mobile         text,
  level          text,
  signed_up_on   text
);

-- ============================================================
-- 3. TABLA DE ENLACE · qué fila de origen se convirtió en qué persona y por qué regla
--    Una fila de origen resuelve como mucho a un contacto (unique).
-- ============================================================
create table contact_source_link (
  link_id        bigserial primary key,
  contact_id     bigint not null references contact(contact_id),
  source_name    text not null check (source_name in ('bookings','shop','classes')),
  source_row_id  text not null,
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
