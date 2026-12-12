-- Migration 004 · two starter segments. Only the JSON DEFINITION is stored, never the people.
-- Consent / email / shared-email filters are NOT in the definitions: the app adds them to every segment.
delete from segment;
insert into segment (name, description, criteria) values
(
  'Win-back: lapsed regulars',
  'Players who paid at least twice but have not paid for more than 180 days. Goal: a reactivation offer for the new season.',
  '{"match":"all","rules":[{"field":"lifecycle_stage","op":"eq","value":"lapsed"},{"field":"paid_count","op":"gte","value":2}]}'::jsonb
),
(
  'Second-visit nudge: one-time customers',
  'Customers with exactly one payment in the last 180 days. Goal: get them to book a second time before they drift away.',
  '{"match":"all","rules":[{"field":"lifecycle_stage","op":"eq","value":"customer"},{"field":"paid_count","op":"eq","value":1}]}'::jsonb
);
