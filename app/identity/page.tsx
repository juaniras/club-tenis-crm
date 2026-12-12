import { METHOD_INFO, REVIEW_REASON } from "@/lib/identity/labels";

export const metadata = { title: "Identity rule · Club de Tenis CRM" };

export default function IdentityPage() {
  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">The identity rule</h1>
        <p className="mt-2 text-stone-700">
          Three systems know our members: court bookings, the club shop and the class sign-ups. None of them shares an
          identifier. This page is the written rule the CRM uses to decide that rows from different systems are the same
          person.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Principles</h2>
        <ul className="list-disc space-y-1 pl-5 text-stone-700">
          <li>The CRM mints its own <b>contact ID</b>. Email is an attribute, never the key, because people change it, share it and leave it blank.</li>
          <li>Every source keeps its own identifier. Link rows record <i>which rule</i> joined them and <i>how confident</i> it was.</li>
          <li>Raw source rows are never cleaned or edited. Cleaning happens in a separate step that returns &ldquo;unknown&rdquo; instead of guessing.</li>
          <li>When evidence is thin, the rule <b>does not merge</b>. A wrong merge is worse than a duplicate, so doubtful pairs go to a review queue.</li>
          <li>A merged ID is not deleted: it keeps pointing to the survivor, so old links never break.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">The passes, in order</h2>
        <p className="text-sm text-stone-600">A row matched by an earlier pass is not reconsidered by a later one. Running it twice gives the same result.</p>
        <ol className="space-y-3">
          {Object.entries(METHOD_INFO).map(([key, m]) => (
            <li key={key} className="rounded-lg border border-stone-200 bg-white p-4">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="rounded bg-stone-900 px-2 py-0.5 text-xs font-medium text-white">Pass {m.pass}</span>
                <span className="font-medium">{m.title}</span>
                <span className="text-xs text-stone-500">{m.confidence} confidence · {m.merges ? "merges" : "does not merge"}</span>
              </div>
              <p className="mt-2 text-sm text-stone-700">{m.text}</p>
              <code className="mt-2 inline-block text-xs text-stone-400">{key}</code>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">How values are cleaned before comparing</h2>
        <ul className="list-disc space-y-1 pl-5 text-stone-700">
          <li><b>Email:</b> trimmed, lower-case, the <code>+tag</code> part removed. Dots are left alone. Anything that is not a valid address becomes &ldquo;unknown&rdquo;.</li>
          <li><b>Phone:</b> Spanish mobiles only (9 digits starting 6 or 7); <code>+34</code>, <code>0034</code>, spaces and dashes are stripped.</li>
          <li><b>Name:</b> lower-case, no accents. A &ldquo;name&rdquo; containing digits (a phone typed in the name field) becomes &ldquo;unknown&rdquo;.</li>
          <li><b>Dates:</b> <code>yyyy-mm-dd</code> or <code>dd/mm/yyyy</code>, never read as month first.</li>
          <li><b>Names compatible?</b> Only first names are compared. Unknown is compatible with anything. Small typos are tolerated in longer names only (so &ldquo;Ana&rdquo; and &ldquo;Eva&rdquo; are never confused).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Why a pair lands in the review queue</h2>
        <ul className="space-y-2 text-sm">
          {Object.entries(REVIEW_REASON).map(([k, v]) => (
            <li key={k} className="rounded border border-stone-200 bg-white p-3">
              <code className="text-xs text-stone-500">{k}</code>
              <div className="text-stone-700">{v}</div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Where the rule lives in code</h2>
        <p className="text-stone-700">
          <code>lib/identity/normalize.ts</code> (cleaning) and <code>lib/identity/resolve.ts</code> (the passes), both pure
          functions with tests. The latest run is summarised in <code>data/resolution_report.md</code>.
        </p>
      </section>
    </div>
  );
}
