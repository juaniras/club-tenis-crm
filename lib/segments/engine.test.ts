import test from "node:test";
import assert from "node:assert/strict";
import { audience, toCsv, validate, type Definition, type Row } from "./engine.ts";

let n = 0;
const row = (o: Partial<Row> = {}): Row => ({
  contact_id: ++n, first_name: "Ana", last_name: "Ruiz", email_norm: `p${n}@example.com`, city: "Madrid", playing_level: null,
  lifecycle_stage: "lapsed", paid_count: 3, total_spend_eur: 90, interaction_count: 3, first_paid_at: "2024-11-01", last_paid_at: "2025-01-10", last_interaction_at: "2025-01-10",
  consent_marketing: true, shared_email: false, ...o,
});
const def = (rules: Definition["rules"], match: Definition["match"] = "all"): Definition => ({ match, rules });

test("consent is always applied: opted-out people never appear, whatever the rules say", () => {
  const rows = [row(), row({ consent_marketing: false }), row({ consent_marketing: false })];
  const a = audience(rows, def([{ field: "lifecycle_stage", op: "eq", value: "lapsed" }]));
  assert.equal(a.matched.length, 3);
  assert.equal(a.people.length, 1);
  assert.equal(a.noConsent, 2);
});

test("a definition cannot mention consent or reachability (cannot be switched off)", () => {
  for (const field of ["consent_marketing", "consent", "email_norm", "shared_email", "reachable"]) {
    const v = validate(def([{ field, op: "eq", value: "true" }]));
    assert.equal(v.ok, false, field);
  }
});

test("no usable email and shared email are removed after consent, and counted", () => {
  const rows = [row(), row({ email_norm: null }), row({ shared_email: true, email_norm: "fam@example.com" })];
  const a = audience(rows, def([{ field: "paid_count", op: "gte", value: 1 }]));
  assert.deepEqual([a.noConsent, a.noEmail, a.sharedEmail, a.people.length], [0, 1, 1, 1]);
});

test("rules: numbers, lists, days since last payment, any/all", () => {
  const rows = [row({ paid_count: 1, last_paid_at: "2026-12-01" }), row({ paid_count: 5, last_paid_at: "2025-06-01" })];
  assert.equal(audience(rows, def([{ field: "paid_count", op: "gte", value: 2 }])).people.length, 1);
  assert.equal(audience(rows, def([{ field: "days_since_last_payment", op: "lte", value: 30 }])).people.length, 1);
  assert.equal(audience(rows, def([{ field: "lifecycle_stage", op: "in", value: ["lapsed", "repeat"] }])).people.length, 2);
  const either = def([{ field: "paid_count", op: "eq", value: 1 }, { field: "paid_count", op: "eq", value: 5 }], "any");
  assert.equal(audience(rows, either).people.length, 2);
  const both = def([{ field: "paid_count", op: "eq", value: 1 }, { field: "paid_count", op: "eq", value: 5 }], "all");
  assert.equal(audience(rows, both).people.length, 0);
});

test("an unknown value never satisfies a rule (no accidental entry)", () => {
  const rows = [row({ playing_level: null }), row({ last_paid_at: null })];
  assert.equal(audience(rows, def([{ field: "playing_level", op: "neq", value: "beginner" }])).matched.length, 0);
  assert.equal(audience(rows, def([{ field: "days_since_last_payment", op: "gt", value: 1 }])).matched.length, 1);
});

test("validation rejects bad definitions", () => {
  assert.equal(validate(null).ok, false);
  assert.equal(validate({ match: "all", rules: [] }).ok, false);
  assert.equal(validate(def([{ field: "nope", op: "eq", value: "x" }])).ok, false);
  assert.equal(validate(def([{ field: "city", op: "gt", value: "x" }])).ok, false);
  assert.equal(validate(def([{ field: "lifecycle_stage", op: "eq", value: "vip" }])).ok, false);
  assert.equal(validate(def([{ field: "paid_count", op: "eq", value: "3" as unknown as number }])).ok, false);
  assert.equal(validate(def([{ field: "paid_count", op: "gte", value: 2 }])).ok, true);
});

test("CSV has only the fields needed, escapes, and sends each address once", () => {
  const rows = [row({ email_norm: "a@example.com", first_name: 'Ana "Nan"' }), row({ email_norm: "a@example.com" }), row({ email_norm: "b@example.com", first_name: null })];
  const csv = toCsv(rows);
  assert.equal(csv.split("\n")[0], "email,first_name,contact_id");
  assert.equal(csv.trim().split("\n").length, 3);
  assert.ok(csv.includes('"Ana ""Nan"""'));
  assert.ok(!/city|spend|level|consent/i.test(csv));
});
