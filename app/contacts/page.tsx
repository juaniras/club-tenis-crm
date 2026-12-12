import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { day, fullName, money } from "@/lib/format";
import type { ContactOverview } from "@/lib/types";
import { ConsentBadge, StageBadge } from "../_components/badges";

const PAGE_SIZE = 25;

type Params = { q?: string; stage?: string; consent?: string; flag?: string; page?: string };

const FLAG_LABEL: Record<string, string> = {
  no_email: "Showing only contacts without a usable email",
  stale: "Showing only contacts with no interaction in the last 24 months",
  unreachable: "Showing only contacts reachable by no channel",
};

function href(p: Params, over: Partial<Params>) {
  const merged = { ...p, ...over };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) if (v && !(k === "page" && v === "1")) qs.set(k, v);
  const s = qs.toString();
  return s ? `/contacts?${s}` : "/contacts";
}

// Live data: the request-time part sits inside <Suspense> (required by Cache Components).
export default function ContactsPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-stone-500">Loading contacts…</p>}>
      <ContactsList searchParams={searchParams} />
    </Suspense>
  );
}

async function ContactsList({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const page = Math.max(1, Number(p.page) || 1);
  const q = (p.q ?? "").replace(/[,()%*\\]/g, " ").trim();

  let query = db().from("contact_overview").select("*", { count: "exact" });
  // every word must match somewhere (name, email, phone or id)
  for (const term of q.split(/\s+/).filter(Boolean)) {
    const ors = [`first_name.ilike.%${term}%`, `last_name.ilike.%${term}%`, `email_norm.ilike.%${term}%`, `phone_norm.ilike.%${term}%`];
    if (/^\d+$/.test(term)) ors.push(`contact_id.eq.${term}`);
    query = query.or(ors.join(","));
  }
  if (["prospect", "customer", "repeat", "lapsed"].includes(p.stage ?? "")) query = query.eq("lifecycle_stage", p.stage!);
  if (p.consent === "in") query = query.eq("consent_marketing", true);
  if (p.consent === "out") query = query.eq("consent_marketing", false).not("consent_source", "is", null);
  if (p.consent === "none") query = query.is("consent_source", null);
  // drill-downs from the data-quality page (same definitions as supabase/migrations/005_data_quality.sql)
  if (p.flag === "no_email") query = query.is("email_norm", null);
  if (p.flag === "stale") query = query.or("last_interaction_at.is.null,last_interaction_at.lt.2024-12-10");
  if (p.flag === "unreachable") query = query.or("consent_marketing.eq.false,and(email_norm.is.null,phone_norm.is.null)");

  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await query.order("contact_id").range(from, from + PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as ContactOverview[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Contacts</h1>
      <p className="mt-1 text-sm text-stone-600">
        One row per person, customer or prospect, with a single CRM-minted identifier. Stage and spend are computed from the
        interactions, never typed in.
      </p>

      {p.flag && FLAG_LABEL[p.flag] && (
        <p className="mt-4 rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {FLAG_LABEL[p.flag]}. <Link href="/contacts" className="underline">Remove this filter</Link> · <Link href="/quality" className="underline">Back to data quality</Link>
        </p>
      )}
      <form className="mt-6 flex flex-wrap items-end gap-3 text-sm" action="/contacts">
        <label className="flex flex-col gap-1">
          <span className="text-stone-500">Search</span>
          <input name="q" defaultValue={q} placeholder="name, email, phone or id" className="w-64 rounded border border-stone-300 bg-white px-3 py-1.5" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-stone-500">Stage</span>
          <select name="stage" defaultValue={p.stage ?? ""} className="rounded border border-stone-300 bg-white px-3 py-1.5">
            <option value="">All</option>
            <option value="prospect">Prospect</option>
            <option value="customer">Customer</option>
            <option value="repeat">Repeat</option>
            <option value="lapsed">Lapsed</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-stone-500">Marketing consent</span>
          <select name="consent" defaultValue={p.consent ?? ""} className="rounded border border-stone-300 bg-white px-3 py-1.5">
            <option value="">All</option>
            <option value="in">Opted in</option>
            <option value="out">Opted out</option>
            <option value="none">Never asked</option>
          </select>
        </label>
        <button className="rounded bg-stone-900 px-4 py-1.5 text-white hover:bg-stone-700">Filter</button>
        {(q || p.stage || p.consent) && <Link href="/contacts" className="py-1.5 text-stone-500 underline">Clear</Link>}
      </form>

      <div className="mt-4 overflow-x-auto rounded-lg border border-stone-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-3 py-2">ID</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">City</th><th className="px-3 py-2">Stage</th><th className="px-3 py-2">Consent</th>
              <th className="px-3 py-2 text-right">Payments</th><th className="px-3 py-2 text-right">Spend</th>
              <th className="px-3 py-2">Last payment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((c) => (
              <tr key={c.contact_id} className="hover:bg-stone-50">
                <td className="px-3 py-2 font-mono text-stone-500">{c.contact_id}</td>
                <td className="px-3 py-2">
                  <Link href={`/contacts/${c.contact_id}`} className="font-medium text-stone-900 underline-offset-2 hover:underline">
                    {fullName(c) ?? <span className="italic text-stone-400">(no name on record)</span>}
                  </Link>
                  {c.needs_review && <span title="Merged with medium confidence: worth a look" className="ml-2 text-xs text-amber-700">⚑ review</span>}
                </td>
                <td className="px-3 py-2 text-stone-600">
                  {c.email_norm ?? <span className="text-stone-400">–</span>}
                  {c.shared_email && <span title="This address is shared by several people" className="ml-1 text-xs text-stone-400">(shared)</span>}
                </td>
                <td className="px-3 py-2 text-stone-600">{c.city ?? "–"}</td>
                <td className="px-3 py-2"><StageBadge stage={c.lifecycle_stage} /></td>
                <td className="px-3 py-2"><ConsentBadge c={c} /></td>
                <td className="px-3 py-2 text-right tabular-nums">{c.paid_count}</td>
                <td className="px-3 py-2 text-right tabular-nums">{money(c.total_spend_eur)}</td>
                <td className="px-3 py-2 text-stone-600">{day(c.last_paid_at)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={9} className="px-3 py-8 text-center text-stone-500">No contacts match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-stone-600">
        <span>
          {total === 0 ? "0 contacts" : `Showing ${from + 1}–${Math.min(from + PAGE_SIZE, total)} of ${total} contacts`}
        </span>
        <span className="flex gap-3">
          {page > 1 ? <Link href={href(p, { page: String(page - 1) })} className="underline">← Previous</Link> : <span className="text-stone-300">← Previous</span>}
          <span>Page {page} of {pages}</span>
          {page < pages ? <Link href={href(p, { page: String(page + 1) })} className="underline">Next →</Link> : <span className="text-stone-300">Next →</span>}
        </span>
      </div>
    </div>
  );
}
