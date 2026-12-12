import { Suspense } from "react";
import Link from "next/link";
import { audience, validate } from "@/lib/segments/engine";
import { loadRows, loadSegments } from "@/lib/segments/load";
import { Funnel } from "../_components/funnel";

export const metadata = { title: "Segments · Club de Tenis CRM" };

export default function SegmentsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <div>
      <Suspense fallback={null}><ErrorNote searchParams={searchParams} /></Suspense>
      <h1 className="text-2xl font-semibold tracking-tight">Segments</h1>
      <p className="mt-1 max-w-3xl text-sm text-stone-600">
        A segment is a saved <b>rule</b>, not a list of people. The count is recomputed from the live data every time you open
        this page. Marketing consent is applied to every segment automatically and cannot be switched off.
      </p>
      <Suspense fallback={<p className="mt-6 text-stone-500">Counting…</p>}>
        <List />
      </Suspense>
    </div>
  );
}

async function ErrorNote({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return error ? <p className="mb-4 rounded bg-red-50 p-3 text-sm text-red-800">Could not save the segment: {error}</p> : null;
}

async function List() {
  const [segments, rows] = await Promise.all([loadSegments(), loadRows()]);
  return (
    <div className="mt-6 space-y-6">
      {segments.map((s) => {
        const v = validate(s.criteria);
        const a = v.ok ? audience(rows, v.def) : null;
        return (
          <section key={s.segment_id} className="grid gap-4 md:grid-cols-[1fr_22rem]">
            <div>
              <h2 className="text-lg font-semibold">
                <Link href={`/segments/${s.segment_id}`} className="underline-offset-2 hover:underline">{s.name}</Link>
              </h2>
              <p className="mt-1 text-sm text-stone-600">{s.description}</p>
              <pre className="mt-3 overflow-x-auto rounded bg-stone-900 p-3 text-xs text-stone-100">{JSON.stringify(s.criteria, null, 2)}</pre>
              <div className="mt-3 flex gap-4 text-sm">
                <Link href={`/segments/${s.segment_id}`} className="underline">See the people</Link>
                <a href={`/segments/${s.segment_id}/export`} className="underline">Download CSV</a>
              </div>
            </div>
            {a ? <Funnel a={a} /> : <p className="text-red-700">Invalid definition: {!v.ok && v.error}</p>}
          </section>
        );
      })}
      <p className="text-sm text-stone-500">
        Want your own segment? Open any segment, edit the JSON in the &ldquo;Try a rule&rdquo; box and press Count. If the rule is valid you can
        save it under a name. Only the rule is stored; the site keeps the 10 most recent segments you create.
      </p>
    </div>
  );
}
