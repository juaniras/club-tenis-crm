import type { ContactOverview, Stage } from "@/lib/types";

const STAGE_STYLE: Record<Stage, string> = {
  prospect: "bg-sky-50 text-sky-800 ring-sky-200",
  customer: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  repeat: "bg-violet-50 text-violet-800 ring-violet-200",
  lapsed: "bg-stone-100 text-stone-600 ring-stone-300",
};
const STAGE_LABEL: Record<Stage, string> = { prospect: "Prospect", customer: "Customer", repeat: "Repeat", lapsed: "Lapsed" };

export const STAGE_HELP: Record<Stage, string> = {
  prospect: "No payment yet (free trial classes do not count as a payment).",
  customer: "Exactly one payment, within the last 180 days.",
  repeat: "Two or more payments, the latest within the last 180 days.",
  lapsed: "Has paid before, but the last payment is more than 180 days old.",
};

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span title={STAGE_HELP[stage]} className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STAGE_STYLE[stage]}`}>
      {STAGE_LABEL[stage]}
    </span>
  );
}

/** Consent is always shown as one of three explicit states, never as a blank. */
export function consentState(c: Pick<ContactOverview, "consent_marketing" | "consent_source">) {
  if (c.consent_marketing) return "in" as const;
  if (c.consent_source) return "out" as const;
  return "none" as const;
}

export function ConsentBadge({ c }: { c: Pick<ContactOverview, "consent_marketing" | "consent_source" | "consent_date"> }) {
  const s = consentState(c);
  const style =
    s === "in" ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
    : s === "out" ? "bg-red-50 text-red-800 ring-red-200"
    : "bg-stone-100 text-stone-600 ring-stone-300";
  const label = s === "in" ? "Opted in" : s === "out" ? "Opted out" : "Never asked";
  const title =
    s === "none" ? "No marketing consent was ever recorded: this person can never be in an audience."
    : `Latest answer: ${s === "in" ? "yes" : "no"}, given on ${c.consent_date} via ${c.consent_source}.`;
  return (
    <span title={title} className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}>
      {label}
    </span>
  );
}
