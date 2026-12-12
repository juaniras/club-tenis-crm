import { db } from "@/lib/db";
import { METHOD_INFO } from "@/lib/identity/labels";

/** Rows resolved by each pass, counted live from the link table (the "size of the identity problem"). */
export async function loadPassCounts() {
  const counts: Record<string, number> = {};
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("contact_source_link").select("match_method").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) counts[r.match_method as string] = (counts[r.match_method as string] ?? 0) + 1;
    if (!data || data.length < 1000) break;
  }
  const { count } = await db().from("contact_overview").select("*", { count: "exact", head: true });
  const total = Object.values(counts).reduce((a, n) => a + n, 0);
  return { counts, total, contacts: count ?? 0 };
}

export async function PassList({ compact = false }: { compact?: boolean }) {
  const { counts, total, contacts } = await loadPassCounts();
  return (
    <div className="space-y-3">
      <p className="text-sm text-stone-700">
        Of <b>{total}</b> source rows, the rule produced <b>{contacts}</b> contacts. How each row was resolved:
      </p>
      <ol className="space-y-3">
        {Object.entries(METHOD_INFO).map(([key, m]) => (
          <li key={key} className="rounded-lg border border-stone-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="rounded bg-stone-900 px-2 py-0.5 text-xs font-medium text-white">Pass {m.pass}</span>
              <span className="font-medium">{m.title}</span>
              <span className="text-xs text-stone-500">{m.confidence} confidence · {m.merges ? "merges" : "does not merge"}</span>
              <span className="ml-auto text-sm tabular-nums"><b>{counts[key] ?? 0}</b> rows <span className="text-stone-400">({total ? (100 * (counts[key] ?? 0) / total).toFixed(1) : "0"}%)</span></span>
            </div>
            {!compact && <p className="mt-2 text-sm text-stone-700">{m.text}</p>}
            {!compact && <code className="mt-2 inline-block text-xs text-stone-400">{key}</code>}
          </li>
        ))}
      </ol>
    </div>
  );
}
