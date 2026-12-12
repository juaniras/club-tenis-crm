// Segment engine. A segment is stored as a JSON DEFINITION (never as a list of rows) and evaluated
// live. Pure functions, no database access, so they are easy to test.
//
// SAFETY RULE: consent is NOT a rule the user can set. `audience()` ALWAYS applies, after the user's
// rules, the three mandatory conditions (marketing consent, usable email, email not shared). There is
// no code path that returns people without them, and a definition that mentions consent is rejected.

export type Row = {
  contact_id: number;
  first_name: string | null;
  last_name: string | null;
  email_norm: string | null;
  city: string | null;
  playing_level: string | null;
  lifecycle_stage: string;
  paid_count: number;
  total_spend_eur: number;
  interaction_count: number;
  first_paid_at: string | null;
  last_paid_at: string | null;
  last_interaction_at: string | null;
  consent_marketing: boolean;
  shared_email: boolean;
};

export type Op = "eq" | "neq" | "in" | "gt" | "gte" | "lt" | "lte";
export type Rule = { field: string; op: Op; value: string | number | (string | number)[] };
export type Definition = { match: "all" | "any"; rules: Rule[] };

type FieldKind = "enum" | "text" | "number";
export const FIELDS: Record<string, { kind: FieldKind; label: string; help: string; values?: string[] }> = {
  lifecycle_stage: { kind: "enum", label: "Lifecycle stage", help: "Derived from payments (see Identity rule page)", values: ["prospect", "customer", "repeat", "lapsed"] },
  paid_count: { kind: "number", label: "Number of payments", help: "Interactions with an amount above zero" },
  total_spend_eur: { kind: "number", label: "Total spend (€)", help: "Sum of all payments" },
  interaction_count: { kind: "number", label: "Number of interactions", help: "Bookings, purchases and class sign-ups" },
  days_since_first_payment: { kind: "number", label: "Days since first payment", help: "Counted from the reference date, 2026-12-10" },
  days_since_last_payment: { kind: "number", label: "Days since last payment", help: "Counted from the reference date, 2026-12-10" },
  days_since_last_interaction: { kind: "number", label: "Days since last interaction", help: "Any interaction, paid or free" },
  city: { kind: "text", label: "City", help: "Most common city on record" },
  playing_level: { kind: "text", label: "Playing level", help: "From the latest class sign-up" },
};
export const OPS: Record<Op, string> = { eq: "is", neq: "is not", in: "is one of", gt: ">", gte: "≥", lt: "<", lte: "≤" };
export const AS_OF = "2026-12-10";

/** Fields that must never appear as a rule: they are enforced by the engine, not chosen by the user. */
const FORBIDDEN = ["consent", "email", "reachable", "shared"];

export function validate(def: unknown): { ok: true; def: Definition } | { ok: false; error: string } {
  const d = def as Partial<Definition> | null;
  if (!d || typeof d !== "object") return { ok: false, error: "Definition must be an object." };
  if (d.match !== "all" && d.match !== "any") return { ok: false, error: "`match` must be 'all' or 'any'." };
  if (!Array.isArray(d.rules) || d.rules.length === 0) return { ok: false, error: "At least one rule is required." };
  if (d.rules.length > 10) return { ok: false, error: "At most 10 rules." };
  for (const r of d.rules) {
    if (!r || typeof r.field !== "string") return { ok: false, error: "Every rule needs a field." };
    if (FORBIDDEN.some((f) => r.field.toLowerCase().includes(f)))
      return { ok: false, error: `'${r.field}' cannot be a rule: consent and reachability are applied automatically to every segment and cannot be switched off.` };
    const f = FIELDS[r.field];
    if (!f) return { ok: false, error: `Unknown field '${r.field}'.` };
    if (!(r.op in OPS)) return { ok: false, error: `Unknown operator '${r.op}'.` };
    if (f.kind !== "number" && !["eq", "neq", "in"].includes(r.op)) return { ok: false, error: `'${r.op}' only works on numbers.` };
    if (r.op === "in") {
      if (!Array.isArray(r.value) || r.value.length === 0) return { ok: false, error: "'is one of' needs a non-empty list." };
    } else if (Array.isArray(r.value)) return { ok: false, error: `'${r.op}' needs a single value.` };
    const vals = Array.isArray(r.value) ? r.value : [r.value];
    for (const v of vals) {
      if (f.kind === "number" && (typeof v !== "number" || !Number.isFinite(v))) return { ok: false, error: `'${r.field}' needs a number.` };
      if (f.kind !== "number" && typeof v !== "string") return { ok: false, error: `'${r.field}' needs text.` };
      if (f.kind === "enum" && !f.values!.includes(v as string)) return { ok: false, error: `'${v}' is not a valid ${r.field}.` };
    }
  }
  return { ok: true, def: d as Definition };
}

const daysBetween = (t: string | null) => (t ? Math.floor((Date.parse(AS_OF) - Date.parse(t.slice(0, 10))) / 86400000) : null);

function valueOf(row: Row, field: string): string | number | null {
  if (field === "days_since_first_payment") return daysBetween(row.first_paid_at);
  if (field === "days_since_last_payment") return daysBetween(row.last_paid_at);
  if (field === "days_since_last_interaction") return daysBetween(row.last_interaction_at);
  const v = (row as Record<string, unknown>)[field];
  return v === undefined || v === null ? null : (typeof v === "number" ? v : String(v));
}

function test(row: Row, r: Rule): boolean {
  const v = valueOf(row, r.field);
  if (v === null) return false; // an unknown value never satisfies a rule, so it never enters by accident
  const norm = (x: unknown) => (typeof x === "string" ? x.toLowerCase() : Number(x));
  const a = typeof v === "string" ? v.toLowerCase() : Number(v);
  switch (r.op) {
    case "eq": return a === norm(r.value);
    case "neq": return a !== norm(r.value);
    case "in": return (r.value as unknown[]).map(norm).includes(a);
    case "gt": return Number(a) > Number(r.value);
    case "gte": return Number(a) >= Number(r.value);
    case "lt": return Number(a) < Number(r.value);
    case "lte": return Number(a) <= Number(r.value);
  }
}

export type Audience = {
  matched: Row[];           // meet the user's rules
  noConsent: number;        // removed: no marketing consent (opted out or never asked)
  noEmail: number;          // removed: no usable email
  sharedEmail: number;      // removed: email shared by several people
  people: Row[];            // the final audience
  uniqueEmails: number;     // distinct addresses (what a campaign would actually send)
};

/** The ONLY function that turns a definition into an audience. Mandatory filters live here. */
export function audience(rows: Row[], def: Definition): Audience {
  const hit = (row: Row) => (def.match === "all" ? def.rules.every((r) => test(row, r)) : def.rules.some((r) => test(row, r)));
  const matched = rows.filter(hit);
  const consented = matched.filter((r) => r.consent_marketing === true);
  const emailable = consented.filter((r) => r.email_norm !== null);
  const people = emailable.filter((r) => !r.shared_email);
  return {
    matched,
    noConsent: matched.length - consented.length,
    noEmail: consented.length - emailable.length,
    sharedEmail: emailable.length - people.length,
    people,
    uniqueEmails: new Set(people.map((p) => p.email_norm)).size,
  };
}

/** Minimal CSV for a campaign tool: only what is needed to send, nothing else. One row per email address. */
export function toCsv(people: Row[]): string {
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const seen = new Set<string>();
  const lines = ["email,first_name,contact_id"];
  for (const p of people) {
    if (!p.email_norm || seen.has(p.email_norm)) continue;
    seen.add(p.email_norm);
    lines.push([esc(p.email_norm), esc(p.first_name ?? ""), String(p.contact_id)].join(","));
  }
  return lines.join("\n") + "\n";
}
