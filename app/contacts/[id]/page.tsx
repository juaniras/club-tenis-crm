import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { METHOD_INFO, REVIEW_REASON } from "@/lib/identity/labels";
import { day, dayTime, daysSince, fullName, money, SOURCE_LABEL, TYPE_LABEL } from "@/lib/format";
import type { ContactOverview, Interaction, ReviewItem, SourceLink } from "@/lib/types";
import { ConsentBadge, consentState, StageBadge, STAGE_HELP } from "../../_components/badges";

type Raw = Record<string, string | number | null>;

/** A value exactly as it arrived, in quotes so stray spaces and odd capitals stay visible. */
function Arrived({ v }: { v: unknown }) {
  if (v === null || v === undefined || v === "") return <span className="text-stone-400">(empty)</span>;
  return <code className="whitespace-pre rounded bg-stone-100 px-1 text-xs">&quot;{String(v)}&quot;</code>;
}

export default function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-stone-500">Loading contact…</p>}>
      <ContactDetail params={params} />
    </Suspense>
  );
}

async function ContactDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id < 1) notFound();

  const { data: found } = await db().from("contact_overview").select("*").eq("contact_id", id).maybeSingle();
  const c = found as ContactOverview | null;
  if (!c) {
    // A dead identifier still resolves: it points at the surviving contact.
    const { data: dead } = await db().from("contact").select("merged_into").eq("contact_id", id).maybeSingle();
    if (dead?.merged_into) redirect(`/contacts/${dead.merged_into}`);
    notFound();
  }

  const [{ data: inter }, { data: lnk }, { data: rev }] = await Promise.all([
    db().from("interaction").select("*").eq("contact_id", id).order("occurred_at", { ascending: false }),
    db().from("contact_source_link").select("*").eq("contact_id", id).order("link_id"),
    db().from("review_queue").select("*").or(`contact_id_a.eq.${id},contact_id_b.eq.${id}`),
  ]);
  const interactions = (inter ?? []) as Interaction[];
  const links = (lnk ?? []) as SourceLink[];
  const reviews = (rev ?? []) as ReviewItem[];

  // the rows exactly as each source delivered them
  const ids = (s: string) => links.filter((l) => l.source_name === s).map((l) => Number(l.source_row_id));
  const [b, s, k] = await Promise.all([
    ids("bookings").length ? db().from("source_bookings").select("*").in("src_row_id", ids("bookings")) : { data: [] },
    ids("shop").length ? db().from("source_shop").select("*").in("src_row_id", ids("shop")) : { data: [] },
    ids("classes").length ? db().from("source_classes").select("*").in("src_row_id", ids("classes")) : { data: [] },
  ]);
  const raw = new Map<string, Raw>();
  for (const r of (b.data ?? []) as Raw[]) raw.set(`bookings:${r.src_row_id}`, r);
  for (const r of (s.data ?? []) as Raw[]) raw.set(`shop:${r.src_row_id}`, r);
  for (const r of (k.data ?? []) as Raw[]) raw.set(`classes:${r.src_row_id}`, r);

  const otherIds = reviews.map((r) => (r.contact_id_a === id ? r.contact_id_b : r.contact_id_a));
  const { data: others } = otherIds.length
    ? await db().from("contact_overview").select("contact_id,first_name,last_name,email_norm").in("contact_id", otherIds)
    : { data: [] };
  const otherName = new Map((others ?? []).map((o) => [o.contact_id as number, o as ContactOverview]));

  const name = fullName(c);
  const cs = consentState(c);
  const sinceLast = daysSince(c.last_paid_at);
  const sources = [...new Set(links.map((l) => l.source_name))];

  return (
    <div className="space-y-8">
      <div>
        <Link href="/contacts" className="text-sm text-stone-500 underline">← All contacts</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{name ?? <span className="italic text-stone-400">(no name on record)</span>}</h1>
          <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-sm text-stone-600" title="Identifier minted by this CRM. It belongs to no source system and never changes.">
            ID {c.contact_id}
          </span>
          <StageBadge stage={c.lifecycle_stage} />
          <ConsentBadge c={c} />
        </div>
        <p className="mt-1 text-sm text-stone-600">
          Seen in {sources.length} source{sources.length === 1 ? "" : "s"} ({sources.map((x) => SOURCE_LABEL[x]).join(", ")}) · {links.length} source row{links.length === 1 ? "" : "s"} resolved into this one person.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border border-stone-200 bg-white p-5">
          <h2 className="mb-3 font-semibold">Contact details</h2>
          <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
            <dt className="text-stone-500">Email</dt>
            <dd>{c.email_norm ?? <span className="text-stone-400">none on record</span>}{c.shared_email && <span className="ml-2 rounded bg-amber-50 px-1.5 text-xs text-amber-800">shared address</span>}</dd>
            <dt className="text-stone-500">Phone</dt><dd>{c.phone_norm ?? <span className="text-stone-400">none on record</span>}</dd>
            <dt className="text-stone-500">City</dt><dd>{c.city ?? "–"}</dd>
            <dt className="text-stone-500">Playing level</dt><dd>{c.playing_level ?? "–"}</dd>
            <dt className="text-stone-500">Marketing consent</dt>
            <dd>
              {cs === "in" && <>Opted in on {c.consent_date} (via {c.consent_source}). Can be emailed.</>}
              {cs === "out" && <>Opted out on {c.consent_date} (via {c.consent_source}). Never in an audience.</>}
              {cs === "none" && <>Never asked. Never in an audience.</>}
            </dd>
          </dl>
          {c.needs_review && <p className="mt-4 rounded bg-amber-50 p-3 text-sm text-amber-900">⚑ Two source records were merged on a medium-confidence rule (same phone, different emails). Worth a human look.</p>}
          {c.shared_email && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-900">This email address is used by more than one person (for example a family booking). It is never sent twice.</p>}
        </section>

        <section className="rounded-lg border border-stone-200 bg-white p-5">
          <h2 className="mb-3 font-semibold">Derived from the interactions</h2>
          <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
            <dt className="text-stone-500">Stage</dt><dd><StageBadge stage={c.lifecycle_stage} /> <span className="text-stone-500">{STAGE_HELP[c.lifecycle_stage]}</span></dd>
            <dt className="text-stone-500">Payments</dt><dd>{c.paid_count} of {c.interaction_count} interactions</dd>
            <dt className="text-stone-500">Total spend</dt><dd>{money(c.total_spend_eur)}</dd>
            <dt className="text-stone-500">First payment</dt><dd>{day(c.first_paid_at)}</dd>
            <dt className="text-stone-500">Last payment</dt><dd>{day(c.last_paid_at)}{sinceLast !== null && <span className="text-stone-500"> ({sinceLast} days before 2026-12-10)</span>}</dd>
          </dl>
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-semibold">Timeline · everything this person did, from every source</h2>
        <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <tr><th className="px-3 py-2">When</th><th className="px-3 py-2">What</th><th className="px-3 py-2">Source</th><th className="px-3 py-2">Channel</th><th className="px-3 py-2 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {interactions.map((i) => (
                <tr key={i.interaction_id}>
                  <td className="px-3 py-2 tabular-nums text-stone-600">{dayTime(i.occurred_at)}</td>
                  <td className="px-3 py-2">{TYPE_LABEL[i.type]}</td>
                  <td className="px-3 py-2 text-stone-600">{SOURCE_LABEL[i.source_name]}</td>
                  <td className="px-3 py-2 text-stone-600">{i.channel}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{i.amount_eur && Number(i.amount_eur) > 0 ? money(i.amount_eur) : <span className="text-stone-400">free</span>}</td>
                </tr>
              ))}
              {interactions.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-stone-500">No interactions.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-1 font-semibold">Sources resolved into this contact · why the CRM thinks these rows are one person</h2>
        <p className="mb-3 text-sm text-stone-600">Each row is exactly as the source delivered it (nothing cleaned), with the rule that linked it here.</p>
        <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <tr><th className="px-3 py-2">Source</th><th className="px-3 py-2">Source row</th><th className="px-3 py-2">As it arrived</th><th className="px-3 py-2">Matched by</th><th className="px-3 py-2 text-right">Score</th></tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {links.map((l) => {
                const r = raw.get(`${l.source_name}:${l.source_row_id}`);
                const m = METHOD_INFO[l.match_method];
                return (
                  <tr key={l.link_id} className="align-top">
                    <td className="px-3 py-2">{SOURCE_LABEL[l.source_name]}</td>
                    <td className="px-3 py-2 font-mono text-xs text-stone-600">
                      {String(r?.booking_id ?? r?.ticket_id ?? r?.signup_id ?? "")}
                      <div className="text-stone-400">row {l.source_row_id}</div>
                    </td>
                    <td className="px-3 py-2 space-y-0.5">
                      {l.source_name === "bookings" && r && <><div>name <Arrived v={r.player_name} /></div><div>email <Arrived v={r.email} /></div><div>phone <Arrived v={r.phone} /></div></>}
                      {l.source_name === "shop" && r && <div>email <Arrived v={r.customer_email} /></div>}
                      {l.source_name === "classes" && r && <><div>name <Arrived v={r.full_name} /></div><div>mobile <Arrived v={r.mobile} /></div></>}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium">Pass {m?.pass}: {m?.title ?? l.match_method}</div>
                      <div className="text-xs text-stone-500">{m?.confidence} confidence</div>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{l.match_score ?? "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {reviews.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">In the review queue · possibly someone else, not merged</h2>
          <ul className="space-y-2">
            {reviews.map((r) => {
              const oid = r.contact_id_a === id ? r.contact_id_b : r.contact_id_a;
              const o = otherName.get(oid);
              return (
                <li key={r.review_id} className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
                  <div>
                    Possibly the same person as{" "}
                    <Link className="font-medium underline" href={`/contacts/${oid}`}>
                      {(o && fullName(o)) ?? "(no name on record)"} · ID {oid}
                    </Link>
                  </div>
                  <div className="mt-1 text-amber-900">{REVIEW_REASON[r.reason] ?? r.reason}</div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
