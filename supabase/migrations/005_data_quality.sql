-- Migration 005 · data-quality panel. Six figures, each one with its own denominator.
-- Every number on the /quality page is read from this view, so the SQL below IS the definition.
-- Reference date: crm_as_of() = 2026-12-10 (see migration 003).
--
-- "Reachable" means: marketing consent AND (a usable email OR a phone). Consent applies to every channel.
drop view if exists data_quality;
create view data_quality with (security_invoker = true) as
with
  c as (select * from contact_overview),
  total as (select count(*)::int as n from c),
  links as (select count(*)::int as n from contact_source_link)
select 1 as metric_id,
       'Contacts with a usable email' as label,
       (select count(*) from c where email_norm is not null)::int as numerator,
       (select n from total) as denominator,
       'contacts' as unit,
       'Email cleaned and valid. Without it a person cannot be in an email audience.' as definition
union all
select 2, 'Contacts with marketing consent',
       (select count(*) from c where consent_marketing)::int,
       (select n from total), 'contacts',
       'Latest answer is "yes". Opted-out and never-asked contacts are not counted.'
union all
select 3, 'Duplicates found and merged',
       ((select n from links) - (select n from total)),
       (select n from links), 'source rows',
       'Source rows that were folded into another row of the same person (source rows minus contacts).'
union all
select 4, 'Source rows left unresolved',
       (select count(*) from contact_source_link where match_method = 'pass4_review_queued')::int,
       (select n from links), 'source rows',
       'Rows that might belong to another contact but whose evidence is too thin to merge: they wait in the review queue for a person to decide.'
union all
select 5, 'Contacts with no interaction in 24 months',
       (select count(*) from c where last_interaction_at is null
          or last_interaction_at < (crm_as_of() - interval '24 months'))::int,
       (select n from total), 'contacts',
       'No booking, purchase or class sign-up in the 24 months before the reference date.'
union all
select 6, 'Contacts reachable by no channel',
       (select count(*) from c where not (consent_marketing and (email_norm is not null or phone_norm is not null)))::int,
       (select n from total), 'contacts',
       'Cannot be contacted for marketing at all: no consent, or neither a usable email nor a phone.';

revoke all on data_quality from anon, authenticated;
