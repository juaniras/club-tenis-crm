import test from "node:test";
import assert from "node:assert/strict";
import { isControl, journeyEntry, JOURNEY } from "./journey.ts";
import { validate, type Row } from "./engine.ts";

let n = 1000;
const row = (o: Partial<Row> = {}): Row => ({
  contact_id: ++n, first_name: "Ana", last_name: "Ruiz", email_norm: `j${n}@example.com`, city: "Madrid", playing_level: null,
  lifecycle_stage: "customer", paid_count: 1, total_spend_eur: 20, interaction_count: 1, first_paid_at: "2026-11-10", last_paid_at: "2026-11-10",
  last_interaction_at: "2026-11-10", consent_marketing: true, shared_email: false, ...o,
});

test("the journey entry rule is a valid definition", () => {
  assert.equal(validate(JOURNEY.entry).ok, true);
});

test("control assignment is deterministic and close to the configured share", () => {
  const ids = Array.from({ length: 5000 }, (_, i) => i + 1);
  assert.deepEqual(ids.map((i) => isControl(i)), ids.map((i) => isControl(i)));
  const share = ids.filter((i) => isControl(i)).length / ids.length;
  assert.ok(share > 0.17 && share < 0.23, `share was ${share}`);
});

test("entry window: too early, in the window, too late", () => {
  const early = row({ first_paid_at: "2026-12-05" });   //  5 days
  const inside = row({ first_paid_at: "2026-11-10" });  // 30 days
  const late = row({ first_paid_at: "2026-10-01" });    // 70 days
  const r = journeyEntry([early, inside, late], new Set());
  assert.deepEqual(r.entrants.map((x) => x.contact_id), [inside.contact_id]);
});

test("someone who paid twice is not in the journey", () => {
  const r = journeyEntry([row({ paid_count: 2, lifecycle_stage: "repeat" })], new Set());
  assert.equal(r.entrants.length, 0);
});

test("no consent, no email, shared email and review-queue contacts never enter", () => {
  const ok = row(), noC = row({ consent_marketing: false }), noE = row({ email_norm: null });
  const shared = row({ shared_email: true }), queued = row();
  const r = journeyEntry([ok, noC, noE, shared, queued], new Set([queued.contact_id]));
  assert.deepEqual(r.entrants.map((x) => x.contact_id), [ok.contact_id]);
  assert.equal(r.inReview, 1);
});

test("treatment and control never overlap and together equal the entrants", () => {
  const rows = Array.from({ length: 200 }, () => row());
  const r = journeyEntry(rows, new Set());
  assert.equal(r.treatment.length + r.control.length, r.entrants.length);
  const t = new Set(r.treatment.map((x) => x.contact_id));
  assert.ok(r.control.every((c) => !t.has(c.contact_id)));
});
