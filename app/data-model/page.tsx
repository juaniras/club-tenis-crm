import { Suspense } from "react";
import Link from "next/link";
import { PassList } from "../_components/passes";

export const metadata = { title: "Data model · Club de Tenis CRM" };

const SOURCES = [
  { table: "source_bookings", id: "booking_id", what: "A court booking (web)", has: "name, email, phone, city, price, opt-in", lacks: "" },
  { table: "source_shop", id: "ticket_id", what: "A shop or café ticket", has: "email, product, amount", lacks: "no name, phone or consent" },
  { table: "source_classes", id: "signup_id", what: "A class sign-up", has: "name, mobile, city, level, plan, opt-in", lacks: "no email" },
];

const STAGES = [
  ["Prospect", "No payment yet. A free trial class is not a payment."],
  ["Customer", "Exactly one payment, within the last 180 days."],
  ["Repeat", "Two or more payments, the last one within 180 days."],
  ["Lapsed", "Has paid before, but the last payment is over 180 days old."],
];

const DECISIONS = [
  ["Email is an attribute, not the key", "People change it, share it or leave it blank. The CRM mints its own contact ID."],
  ["A wrong merge is worse than a duplicate", "A false merge sends one person's data to another. A duplicate only double-counts. Doubtful pairs wait for a human."],
  ["Shared-email contacts never enter an audience", "We cannot tell which family member gave consent."],
  ["Consent is not a rule the user can set", "It is applied at the bottom of every audience. A rule that mentions it is rejected."],
  ["Consent has three states", "Opted in, opted out, never asked. 'Never asked' must not be mistaken for 'said no'."],
  ["Lifecycle is derived in a view", "A stored stage is right only on the day it was written."],
  ["Segments store the rule, not the people", "A stored list would be wrong the moment someone opted out."],
];

function Box({ title, children, tone = "bg-white" }: { title: string; children: React.ReactNode; tone?: string }) {
  return (
    <div className={`rounded-lg border border-stone-200 p-3 text-sm ${tone}`}>
      <div className="font-mono text-xs font-semibold text-stone-900">{title}</div>
      <div className="mt-1 text-xs text-stone-600">{children}</div>
    </div>
  );
}

export default function DataModelPage() {
  return (
    <div className="max-w-4xl space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Data model</h1>
        <p className="mt-2 text-stone-700">
          What a customer is, where the data comes from, how it is joined, and what is calculated rather than typed in.
          All data is invented. The long version is <code className="text-xs">docs/data-model.md</code> in the repository.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">What is a customer?</h2>
        <p className="text-stone-700">
          A <b>person</b>, customer or prospect, in one table (<code>contact</code>). No household or company entity: a
          parent who books for their children is the &ldquo;several people, one email&rdquo; case that the identity rule must
          not merge blindly.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">How the pieces connect</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {SOURCES.map((s) => (
            <Box key={s.table} title={s.table} tone="bg-stone-50">
              <div><b>{s.what}</b></div>
              <div>own id: <code>{s.id}</code></div>
              <div>has: {s.has}</div>
              {s.lacks && <div className="text-amber-800">{s.lacks}</div>}
            </Box>
          ))}
        </div>
        <div className="text-center text-xs text-stone-500">↓ raw rows, never cleaned, never point at a person directly ↓</div>
        <Box title="contact_source_link" tone="bg-sky-50">
          Which source row became which person, with the rule that joined it (<code>match_method</code>) and its confidence (<code>match_score</code>). A source row resolves to at most one person.
        </Box>
        <div className="text-center text-xs text-stone-500">↓ many links → one person ↓</div>
        <div className="grid gap-3 md:grid-cols-3">
          <Box title="contact" tone="bg-emerald-50">
            One row per person. <code>contact_id</code> is minted by the CRM. Email and phone are search attributes, never keys. Holds consent and <code>merged_into</code>.
          </Box>
          <Box title="interaction" tone="bg-emerald-50">
            Everything the person did: booking, purchase, class sign-up. Date, amount, channel, source.
          </Box>
          <Box title="review_queue" tone="bg-amber-50">
            Pairs the rule could not decide. Not merged: a person decides.
          </Box>
        </div>
        <div className="text-center text-xs text-stone-500">↓ computed by SQL views, never stored ↓</div>
        <div className="grid gap-3 md:grid-cols-3">
          <Box title="contact_overview (view)" tone="bg-violet-50">
            Frequency, value, recency and the lifecycle stage, calculated from the interactions.
          </Box>
          <Box title="data_quality (view)" tone="bg-violet-50">
            The six quality figures, each with its denominator. <Link href="/quality" className="underline">See them</Link>.
          </Box>
          <Box title="segment" tone="bg-violet-50">
            A saved JSON rule. Counts are live. <Link href="/segments" className="underline">See them</Link>.
          </Box>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-stone-700">
          <li>A contact has many interactions; an interaction belongs to exactly one contact.</li>
          <li>A contact has many source links; a source row resolves to at most one contact.</li>
          <li>The raw source tables are only reachable through the link table.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Derived attributes</h2>
        <p className="text-sm text-stone-700">
          Computed in <code>contact_overview</code> from the interactions, relative to the reference date <b>2026-12-10</b> (the last
          date in the invented data, so every number is reproducible).
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-stone-700">
          <li><b>Frequency:</b> number of payments (interactions with an amount above zero).</li>
          <li><b>Value:</b> total spend in euros.</li>
          <li><b>Recency:</b> date of the last payment and of the last interaction.</li>
        </ul>
        <div className="grid gap-2 md:grid-cols-2">
          {STAGES.map(([name, text]) => (
            <div key={name} className="rounded-lg border border-stone-200 bg-white p-3 text-sm"><b>{name}.</b> {text}</div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Decisions and why</h2>
        <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-stone-100 align-top">
              {DECISIONS.map(([d, why]) => (
                <tr key={d}><td className="w-72 px-3 py-2 font-medium">{d}</td><td className="px-3 py-2 text-stone-700">{why}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">The identity rule, with its counts</h2>
        <p className="text-sm text-stone-700">
          The CRM mints its own ID; email and phone are only matching keys. Rows are compared in passes, strongest evidence first,
          and a row settled by an earlier pass is never reconsidered. Doubtful pairs are never merged: they wait for a person. The
          full wording of each pass is on the <Link href="/identity" className="underline">Identity rule</Link> page.
        </p>
        <Suspense fallback={<p className="text-stone-500">Counting rows per pass…</p>}>
          <PassList compact />
        </Suspense>
        <p className="text-sm text-stone-600">
          Rows in <b>pass 5</b> matched nothing and became their own contact. They are not failures: they are the size of the identity problem.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Known limits</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-stone-700">
          <li>Identity coverage is <b>95.1%</b>, not 100%: 1,014 correct pairs, 0 false merges, 52 missed pairs (people with no key in common, and look-alikes that go to review).</li>
          <li>No contact is inactive for 24 months in this data, so that quality figure is 0%.</li>
          <li>The public site has no login, so editing is limited on purpose: anyone can define and save a segment rule (the two starter segments are protected), but nobody can change contacts or consent.</li>
          <li>The <code>merged_into</code> trail for a &ldquo;dead&rdquo; ID exists and is honoured (an old ID redirects to the survivor), but it is empty today: the resolver runs in one batch, so IDs are minted after merging. A screen to resolve the review queue would be the first thing to create dead IDs.</li>
        </ul>
      </section>
    </div>
  );
}
