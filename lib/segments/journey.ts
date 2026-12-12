// The journey specification, as data. The /activation page renders this same object, and the
// entry list is computed live with the segment engine, so the plan on paper and the numbers on screen
// cannot drift apart.
import { audience, type Audience, type Definition, type Row } from "./engine.ts";

export const JOURNEY = {
  name: "Second-visit nudge",
  goal: "Turn a one-time payer into a returning player before the habit fades.",
  // The event that starts the clock for a person.
  trigger: {
    event: "first_paid_interaction",
    description: "A person's FIRST payment is recorded: a court booking, a shop purchase or a class sign-up with an amount above zero.",
  },
  // Who is allowed in. Evaluated live; the person enters once the wait has passed and leaves when they pay again.
  entry: {
    match: "all",
    rules: [
      { field: "lifecycle_stage", op: "eq", value: "customer" },
      { field: "paid_count", op: "eq", value: 1 },
      { field: "days_since_first_payment", op: "gte", value: 14 },
      { field: "days_since_first_payment", op: "lte", value: 45 },
    ],
  } as Definition,
  waitDays: 14,
  windowDays: 45,
  controlShare: 0.2,
  successMetric: "A second payment within 30 days of entering the journey.",
} as const;

/** Stable, order-independent assignment: the same person always lands in the same arm. */
export function isControl(contactId: number, share: number = JOURNEY.controlShare): boolean {
  const h = Math.imul(contactId, 2654435761) >>> 0; // Knuth multiplicative hash, 32 bits
  return h % 1000 < share * 1000;
}

export type JourneyEntry = {
  funnel: Audience;
  inReview: number;       // removed: the person is in the identity review queue (might be a duplicate)
  entrants: Row[];        // everyone who qualifies
  treatment: Row[];       // will receive the message
  control: Row[];         // held out: counted, never contacted
};

/** `reviewIds` = contact ids that appear in the identity review queue (status pending). */
export function journeyEntry(rows: Row[], reviewIds: Set<number>): JourneyEntry {
  const funnel = audience(rows, JOURNEY.entry);
  const entrants = funnel.people.filter((p) => !reviewIds.has(p.contact_id));
  return {
    funnel,
    inReview: funnel.people.length - entrants.length,
    entrants,
    treatment: entrants.filter((p) => !isControl(p.contact_id)),
    control: entrants.filter((p) => isControl(p.contact_id)),
  };
}
