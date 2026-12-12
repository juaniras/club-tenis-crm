import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";

export const metadata = { title: "Data quality · Club de Tenis CRM" };

type Metric = { metric_id: number; label: string; numerator: number; denominator: number; unit: string; definition: string };

// Where a figure can be drilled down to the people behind it (contact-level figures only).
const DRILL: Record<number, { href: string; text: string }> = {
  1: { href: "/contacts?flag=no_email", text: "See contacts without email" },
  2: { href: "/contacts?consent=none", text: "See contacts never asked" },
  5: { href: "/contacts?flag=stale", text: "See inactive contacts" },
  6: { href: "/contacts?flag=unreachable", text: "See unreachable contacts" },
};
// For these figures a HIGH percentage is good news; for the others it is a problem (3 is neutral).
const HIGH_IS_GOOD = new Set([1, 2]);
const HIGH_IS_BAD = new Set([4, 5, 6]);

export default function QualityPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Data quality</h1>
      <p className="mt-1 max-w-3xl text-sm text-stone-600">
        Six numbers that say how far this data can be trusted. Each one is shown with its denominator, because &ldquo;40&rdquo;
        means nothing until you know &ldquo;out of what&rdquo;. They are computed live by the SQL view{" "}
        <code className="text-xs">data_quality</code> (<code className="text-xs">supabase/migrations/005_data_quality.sql</code>).
      </p>
      <Suspense fallback={<p className="mt-6 text-stone-500">Computing…</p>}>
        <Cards />
      </Suspense>
    </div>
  );
}

async function Cards() {
  const { data, error } = await db().from("data_quality").select("*").order("metric_id");
  if (error) throw new Error(error.message);
  const metrics = (data ?? []) as Metric[];
  return (
    <>
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {metrics.map((m) => {
          const pct = m.denominator ? (100 * m.numerator) / m.denominator : 0;
          const tone = HIGH_IS_GOOD.has(m.metric_id) ? (pct >= 70 ? "text-emerald-700" : pct >= 40 ? "text-amber-700" : "text-red-700")
            : HIGH_IS_BAD.has(m.metric_id) ? (pct <= 10 ? "text-emerald-700" : pct <= 30 ? "text-amber-700" : "text-red-700")
            : "text-stone-900";
          const d = DRILL[m.metric_id];
          return (
            <section key={m.metric_id} className="flex flex-col rounded-lg border border-stone-200 bg-white p-5">
              <h2 className="text-sm font-medium text-stone-600">{m.metric_id}. {m.label}</h2>
              <div className={`mt-2 text-4xl font-semibold tabular-nums ${tone}`}>{pct.toFixed(1)}%</div>
              <div className="mt-1 text-sm tabular-nums text-stone-700">
                <b>{m.numerator}</b> of <b>{m.denominator}</b> {m.unit}
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded bg-stone-100"><div className="h-full bg-stone-700" style={{ width: `${Math.min(100, pct)}%` }} /></div>
              <p className="mt-3 flex-1 text-xs text-stone-500">{m.definition}</p>
              {d && <Link href={d.href} className="mt-3 text-sm underline">{d.text} →</Link>}
              {m.metric_id === 4 && <p className="mt-3 text-xs text-stone-500">Decisions pending for a person: see each contact&apos;s page.</p>}
            </section>
          );
        })}
      </div>
      <p className="mt-6 max-w-3xl text-sm text-stone-600">
        Colours: for 1 and 2 a high share is good; for 4, 5 and 6 a high share is a problem; 3 is just a measure of how much
        duplication the CRM had to clean. Thresholds are a judgement call, not a standard.
      </p>
    </>
  );
}
