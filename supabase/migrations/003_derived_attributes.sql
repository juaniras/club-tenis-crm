-- Migration 003 · derived attributes (recency, frequency, value) and lifecycle stage.
-- Nothing here is typed in by hand: every value is computed from `interaction` and `contact`.
-- The lifecycle stage is DERIVED, so the stored column is dropped (a stored copy could go stale).

-- One place for the reference date. The synthetic data ends on 2026-12-10, so "today" for every
-- recency calculation is fixed there; that keeps every number on screen reproducible.
create or replace function crm_as_of() returns date
  language sql immutable as $$ select date '2026-12-10' $$;

alter table contact drop column if exists lifecycle_stage;

-- A "paid" interaction is one with an amount above zero (a free trial class is NOT paid).
-- Lifecycle:  prospect = no paid interaction yet
--             customer = exactly 1 paid interaction, the last one within 180 days
--             repeat   = 2+ paid interactions, the last one within 180 days
--             lapsed   = has paid before, but the last payment is more than 180 days old
drop view if exists contact_overview;
create view contact_overview with (security_invoker = true) as
select
  c.contact_id, c.email_norm, c.phone_norm, c.first_name, c.last_name, c.city,
  c.consent_marketing, c.consent_source, c.consent_date, c.playing_level,
  c.shared_email, c.needs_review, c.merged_into, c.created_at,
  count(i.interaction_id)                                         as interaction_count,
  count(i.interaction_id) filter (where i.amount_eur > 0)         as paid_count,
  coalesce(sum(i.amount_eur) filter (where i.amount_eur > 0), 0)  as total_spend_eur,
  min(i.occurred_at) filter (where i.amount_eur > 0)              as first_paid_at,
  max(i.occurred_at) filter (where i.amount_eur > 0)              as last_paid_at,
  max(i.occurred_at)                                              as last_interaction_at,
  case
    when count(i.interaction_id) filter (where i.amount_eur > 0) = 0 then 'prospect'
    when max(i.occurred_at) filter (where i.amount_eur > 0) < (crm_as_of() - 180)::timestamptz then 'lapsed'
    when count(i.interaction_id) filter (where i.amount_eur > 0) >= 2 then 'repeat'
    else 'customer'
  end                                                             as lifecycle_stage,
  (c.email_norm is not null and c.consent_marketing)              as can_email
from contact c
left join interaction i on i.contact_id = c.contact_id
where c.merged_into is null
group by c.contact_id;

-- The view must not be readable through the public API: only the server (service role) uses it.
revoke all on contact_overview from anon, authenticated;
