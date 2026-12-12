import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { audience, FIELDS, OPS, validate } from "@/lib/segments/engine";
import { loadRows, loadSegment } from "@/lib/segments/load";
import { day, fullName, money } from "@/lib/format";
import { Funnel } from "../../_components/funnel";
import { saveSegment } from "../actions";

export default function SegmentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ def?: string }> }) {
  return (
    <Suspense fallback={<p className="text-stone-500">Loading segment…</p>}>
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Detail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ def?: string }> }) {
  const id = Number((await params).id);
  const { def: tryDef } = await searchParams;
  if (!Number.isInteger(id) || id < 1) notFound();
  const seg = await loadSegment(id);
  if (!seg) notFound();

  // "Try a rule": a draft definition from the URL. It is validated like any other and NEVER saved.
  let draft: unknown = seg.criteria;
  let parseError: string | null = null;
  if (tryDef) {
    try { draft = JSON.parse(tryDef); } catch { parseError = "That is not valid JSON."; }
  }
  const v = validate(parseError ? seg.criteria : draft);
  const rows = await loadRows();
  const a = v.ok ? audience(rows, v.def) : null;
  const shown = JSON.stringify(parseError ? tryDef : draft, null, 2);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/segments" className="text-sm text-stone-500 underline">← All segments</Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{seg.name}</h1>
        <p className="mt-1 text-sm text-stone-600">{seg.description}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_22rem]">
        <section>
          <h2 className="mb-2 font-semibold">Try a rule</h2>
          <form action={`/segments/${id}`} className="space-y-2">
            <textarea name="def" defaultValue={shown} rows={12} spellCheck={false} className="w-full rounded border border-stone-300 bg-white p-3 font-mono text-xs" />
            <div className="flex items-center gap-3 text-sm">
              <button className="rounded bg-stone-900 px-4 py-1.5 text-white hover:bg-stone-700">Count</button>
              {tryDef && <Link href={`/segments/${id}`} className="underline text-stone-500">Back to the saved rule</Link>}
            </div>
          </form>
          {(parseError || (!v.ok && v.error)) && <p className="mt-2 rounded bg-red-50 p-3 text-sm text-red-800">{parseError ?? (!v.ok && v.error)}</p>}
          {tryDef && v.ok && (
            <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-3 text-sm">
              <p className="text-amber-900">This is a draft: it is not saved yet, and the saved rule above is unchanged.</p>
              <form action={saveSegment} className="mt-2 flex flex-wrap items-end gap-2">
                <input type="hidden" name="def" value={JSON.stringify(v.def)} />
                <label className="flex flex-col gap-1">
                  <span className="text-stone-600">Name for the new segment</span>
                  <input name="name" required minLength={3} maxLength={60} className="w-72 rounded border border-stone-300 bg-white px-3 py-1.5" />
                </label>
                <button className="rounded bg-stone-900 px-4 py-1.5 text-white hover:bg-stone-700">Save as new segment</button>
              </form>
            </div>
          )}
          <details className="mt-4 text-sm text-stone-600">
            <summary className="cursor-pointer">Fields and operators you can use</summary>
            <ul className="mt-2 space-y-1">
              {Object.entries(FIELDS).map(([k, f]) => (
                <li key={k}><code className="text-xs">{k}</code> · {f.label}: {f.help}{f.values && <> (one of {f.values.join(", ")})</>}</li>
              ))}
            </ul>
            <p className="mt-2">Operators: {Object.entries(OPS).map(([k, o]) => `${k} (${o})`).join(", ")}. Use <code>&quot;match&quot;: &quot;any&quot;</code> for OR.</p>
            <p className="mt-2">Consent and email are <b>not</b> fields: they are always applied for you.</p>
          </details>
        </section>
        <section className="space-y-3">
          {a && <Funnel a={a} />}
          {a && !tryDef && <a href={`/segments/${id}/export`} className="inline-block rounded border border-stone-300 bg-white px-4 py-1.5 text-sm hover:bg-stone-50">Download CSV (email, first name, id)</a>}
        </section>
      </div>

      {a && (
        <section>
          <h2 className="mb-2 font-semibold">The audience · {a.people.length} people</h2>
          <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr><th className="px-3 py-2">ID</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">City</th><th className="px-3 py-2 text-right">Payments</th><th className="px-3 py-2 text-right">Spend</th><th className="px-3 py-2">Last payment</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {a.people.slice(0, 50).map((p) => (
                  <tr key={p.contact_id}>
                    <td className="px-3 py-2 font-mono text-stone-500">{p.contact_id}</td>
                    <td className="px-3 py-2"><Link className="underline-offset-2 hover:underline" href={`/contacts/${p.contact_id}`}>{fullName(p) ?? "(no name)"}</Link></td>
                    <td className="px-3 py-2 text-stone-600">{p.email_norm}</td>
                    <td className="px-3 py-2 text-stone-600">{p.city ?? "–"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.paid_count}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{money(p.total_spend_eur)}</td>
                    <td className="px-3 py-2 text-stone-600">{day(p.last_paid_at)}</td>
                  </tr>
                ))}
                {a.people.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-stone-500">Nobody can be contacted with this rule.</td></tr>}
              </tbody>
            </table>
          </div>
          {a.people.length > 50 && <p className="mt-2 text-sm text-stone-500">Showing the first 50 of {a.people.length}. The CSV has everyone.</p>}
        </section>
      )}
    </div>
  );
}
