-- Migración 002 · email compartido y revisión (equivale a los cambios de contact en schema.sql).
-- Se puede ejecutar sobre una base ya creada sin perder las tablas de origen.
alter table contact drop constraint if exists contact_email_norm_key;
alter table contact add column if not exists shared_email boolean not null default false;
alter table contact add column if not exists needs_review boolean not null default false;
drop index if exists contact_email_unique;
create unique index contact_email_unique on contact(email_norm)
  where shared_email = false and merged_into is null;
