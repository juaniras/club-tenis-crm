import { Suspense } from "react";
import Link from "next/link";
import { OPS } from "@/lib/segments/engine";
import { JOURNEY, journeyEntry } from "@/lib/segments/journey";
import { loadReviewIds, loadRows } from "@/lib/segments/load";

export const metadata = { title: "Activation plan · Club de Tenis CRM" };

const ruleText = (r: { field: string; op: string; value: unknown }) => `${r.field} ${OPS[r.op as keyof typeof OPS]} ${JSON.stringify(r.value)}`;

export default function ActivationPage() {
  return (
    <div className="max-w-4xl space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Activation plan</h1>
        <p className="mt-2 text-stone-700">
          How the segments become action. One journey is specified in full (it is computed live below); the two segments
          also have a one-off campaign plan.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Journey: {JOURNEY.name}</h2>
        <p className="text-stone-700">{JOURNEY.goal}</p>
        <dl className="grid gap-x-6 gap-y-4 text-sm md:grid-cols-[11rem_1fr]">
          <dt className="font-medium text-stone-500">Trigger event</dt>
          <dd><code className="text-xs">{JOURNEY.trigger.event}</code> · {JOURNEY.trigger.description}</dd>

          <dt className="font-medium text-stone-500">Who enters</dt>
          <dd>
            Everyone who matches <b>all</b> of these, checked live:
            <ul className="mt-1 list-disc pl-5">{JOURNEY.entry.rules.map((r, i) => <li key={i}><code className="text-xs">{ruleText(r)}</code></li>)}</ul>
            <span className="text-stone-500">In words: exactly one payment, made between {JOURNEY.waitDays} and {JOURNEY.windowDays} days ago, and no second payment since.</span>
          </dd>

          <dt className="font-medium text-stone-500">Exclusions</dt>
          <dd>
            <ul className="list-disc pl-5">
              <li><b>No marketing consent</b> (opted out or never asked). Applied automatically, cannot be switched off.</li>
              <li><b>No usable email.</b> The only channel of this journey is email.</li>
              <li><b>Shared email address</b> (family). We cannot tell who gave consent.</li>
              <li><b>In the identity review queue.</b> The contact might be a duplicate of someone else and could get the message twice.</li>
              <li><b>Already paid a second time.</b> They leave the journey the moment it happens: the entry rule is re-checked before every send.</li>
            </ul>
          </dd>

          <dt className="font-medium text-stone-500">Control group</dt>
          <dd>
            {JOURNEY.controlShare * 100}% of entrants are held out and never contacted. The split is a fixed function of the
            contact ID, so a person always stays in the same arm and the split can be reproduced by anyone.
          </dd>

          <dt className="font-medium text-stone-500">Message</dt>
          <dd>One email on the day the person becomes eligible (day {JOURNEY.waitDays}): a court-booking invitation for next week, no discount. No second email.</dd>

          <dt className="font-medium text-stone-500">Success metric</dt>
          <dd>{JOURNEY.successMetric} Compare the rate in the message group against the control group; the difference is the effect of the email.</dd>

          <dt className="font-medium text-stone-500">Guardrail</dt>
          <dd>Unsubscribes and spam complaints in the message group. If either rises above the control group&apos;s baseline, stop.</dd>
        </dl>
      </section>

      <Suspense fallback={<p className="text-stone-500">Counting who is in the journey right now…</p>}>
        <LiveEntry />
      </Suspense>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">One-off campaigns for the saved segments</h2>
        <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <tr><th className="px-3 py-2">Segment</th><th className="px-3 py-2">Channel and timing</th><th className="px-3 py-2">Message</th><th className="px-3 py-2">Measure</th></tr>
            </thead>
            <tbody className="divide-y divide-stone-100 align-top">
              <tr>
                <td className="px-3 py-3"><Link href="/segments/1" className="font-medium underline">Win-back: lapsed regulars</Link></td>
                <td className="px-3 py-3">Email, one send in the week before the new season opens. A reminder 7 days later only to people who did not open the first.</td>
                <td className="px-3 py-3">&ldquo;The courts are open again&rdquo;: a free first hour back, valid 3 weeks.</td>
                <td className="px-3 py-3">Bookings within 21 days, versus a 20% holdout that gets nothing.</td>
              </tr>
              <tr>
                <td className="px-3 py-3"><Link href="/segments/2" className="font-medium underline">Second-visit nudge: one-time customers</Link></td>
                <td className="px-3 py-3">Runs continuously as the journey above, not as a one-off blast.</td>
                <td className="px-3 py-3">See the journey.</td>
                <td className="px-3 py-3">See the journey.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">How the data leaves the CRM</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-stone-700">
          <li>A saved segment exports a CSV with only <code>email, first_name, contact_id</code>, one row per address. Never spend, city or level.</li>
          <li>The audience is recomputed at the moment of export, so someone who opted out this morning is not in this afternoon&apos;s file.</li>
          <li>Only the rule is stored, never a frozen list of people.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">What this plan cannot tell you (yet)</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-stone-700">
          <li><b>It is too small to prove anything.</b> To detect a 10-point lift on a 30% baseline you need roughly 340 people in each arm. Today the journey has a handful of entrants, so any result would be a story, not evidence. The plan is written for the flow a real club would have over a season.</li>
          <li><b>No frequency cap is enforced.</b> This CRM does not record campaigns sent, so &ldquo;no more than one marketing email every 14 days&rdquo; has to be enforced by the sending tool.</li>
          <li><b>Consent is the real ceiling.</b> Only 40% of contacts have opted in. Growing that number is worth more than any message.</li>
        </ul>
      </section>
    </div>
  );
}

async function LiveEntry() {
  const [rows, reviewIds] = await Promise.all([loadRows(), loadReviewIds()]);
  const j = journeyEntry(rows, reviewIds);
  const f = j.funnel;
  const lines: [string, string, number][] = [
    ["Meet the entry rule", "", f.matched.length],
    ["No marketing consent", "removed", -f.noConsent],
    ["No usable email", "removed", -f.noEmail],
    ["Shared email address", "removed", -f.sharedEmail],
    ["In the identity review queue", "removed", -j.inReview],
  ];
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Who is in the journey right now</h2>
      <p className="text-sm text-stone-600">Live count at the reference date, 2026-12-10, using the same engine as the Segments page.</p>
      <div className="max-w-xl rounded-lg border border-stone-200 bg-white p-4">
        <table className="w-full text-sm">
          <tbody>
            {lines.map(([label, , n]) => (
              <tr key={label} className="border-b border-stone-100">
                <td className="py-1.5">{label}</td>
                <td className="py-1.5 text-right tabular-nums">{n < 0 ? `−${-n}` : n}</td>
              </tr>
            ))}
            <tr><td className="pt-2 font-semibold">Entrants</td><td className="pt-2 text-right text-lg font-semibold tabular-nums">{j.entrants.length}</td></tr>
            <tr><td className="text-stone-600">→ will receive the email</td><td className="text-right tabular-nums">{j.treatment.length}</td></tr>
            <tr><td className="text-stone-600">→ control (held out)</td><td className="text-right tabular-nums">{j.control.length}</td></tr>
          </tbody>
        </table>
      </div>
      {j.entrants.length > 0 && (
        <p className="text-sm text-stone-600">
          Entrant IDs: {j.entrants.map((p, i) => (
            <span key={p.contact_id}>{i > 0 && ", "}<Link href={`/contacts/${p.contact_id}`} className="underline">{p.contact_id}</Link>{j.control.includes(p) ? " (control)" : ""}</span>
          ))}
        </p>
      )}
    </section>
  );
}
