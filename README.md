# Club de Tenis CRM

A small CRM for a **fictional tennis club**, built to answer one question a marketing manager actually asks:

> *"Who can I email today, and why them?"*

**Live app:** https://club-tenis-crm.vercel.app (public, no login)
**All data is invented.** Every name, email and phone number is generated. Nothing real is in the repository or the site.

---

## The problem it solves

The club knows its members through three systems that do not talk to each other:

| System | Knows | Does not know |
|---|---|---|
| Court bookings | name, email, phone, consent | |
| Club shop | email, what was bought | name, phone, consent |
| Class sign-ups | name, mobile, level | email |

The same person appears in two or three of them, under different emails, a typo, or a phone number typed in the name
field. Without a single view you cannot count your customers, you cannot tell who has gone quiet, and you risk emailing
someone who said no. This CRM gives every person **one ID**, joins the three sources onto it, and keeps a written rule for
why.

**What it found in the invented data:** 670 rows from the three systems turned out to be **260 people** (there are 239
real ones; see "How much to trust it").

---

## A two-minute tour

| Screen | Use it to | Try this |
|---|---|---|
| [Contacts](https://club-tenis-crm.vercel.app/contacts) | Find a person; see their stage, consent and spend. | Filter by *Lapsed*, then open anyone. |
| A contact page | See everything about one person, and **why the CRM thinks these rows are one person**. | Open contact **1**: the bottom table shows each source row exactly as it arrived, and the rule that joined it. |
| [Segments](https://club-tenis-crm.vercel.app/segments) | See a saved audience and how many people can really be emailed. | Win-back starts at 49 people and ends at **18**. The funnel shows where the other 31 went. |
| [Data quality](https://club-tenis-crm.vercel.app/quality) | Know how far to trust the data. | Six numbers, each with its denominator. |
| [Activation plan](https://club-tenis-crm.vercel.app/activation) | See the journey: trigger, who enters, exclusions, control group. | The "who is in the journey right now" table is live. |
| [Identity rule](https://club-tenis-crm.vercel.app/identity) | Read the rule that decides who is the same person. | |
| [Data model](https://club-tenis-crm.vercel.app/data-model) | See how the tables connect. | |

---

## How to read the numbers

**Lifecycle stage** is calculated, never typed in. The reference date is 10 Dec 2026.

| Stage | Meaning |
|---|---|
| Prospect | Has not paid yet (a free trial class is not a payment). |
| Customer | One payment, in the last 180 days. |
| Repeat | Two or more payments, the last one in the last 180 days. |
| Lapsed | Has paid, but not in the last 180 days. |

**Consent** has three states, and they are not the same thing: *opted in*, *opted out* (said no) and *never asked*.
Only the first can ever be in an audience.

**An audience is never just the rule.** Every segment shows a funnel:

```
Meet the rules                       49
No marketing consent                −30     opted out, or never asked
No usable email                       0
Shared email address                 −1     a family address: we cannot tell who consented
Audience                             18
```

You cannot switch the consent step off. A rule that tries to (for example `consent_marketing`) is rejected with an
explanation. This is on purpose: the single most expensive mistake a CRM can make is emailing someone who refused.

---

## How it decides "same person"

Rows from different systems are compared in passes (0 to 5), from strongest evidence to weakest. A row settled by an earlier pass is never reconsidered.

- **Pass 0:** exact duplicate row → folded onto the first copy.
- **Pass 1:** same email (cleaned) → same person, unless the first names clearly differ (a parent booking for a child).
- **Pass 2:** no email, same phone → same person.
- **Pass 3:** same phone but different emails → same person, **flagged for a human to check**.
- **Pass 4:** same name and city but nothing else in common → **not merged**; sent to a review queue.
- **Pass 5:** nothing matches → a person of their own.

The principle: **a wrong merge is worse than a duplicate.** A duplicate only double-counts someone. A wrong merge sends one
person's history and consent to another. When the evidence is thin, the CRM does not guess.

---

## How much to trust it

The data is generated, so the true answer is known and the CRM can be graded against it:

| | |
|---|---|
| Real people in the data | 239 |
| Contacts the CRM ended up with | 260 |
| Pairs of rows correctly joined | 1,014 |
| Pairs wrongly joined (**false merges**) | **0** |
| Pairs of the same person it missed | 52 |
| Precision / coverage | 100% / 95.1% |

The 21 extra contacts are people the data does not allow to be joined: six pairs of look-alikes sent to review, eight
people whose shop and class records share no key, and a few shop tickets with no email at all. They are shown, not hidden.
The full breakdown is in [`data/resolution_report.md`](data/resolution_report.md).

The six data-quality figures (each is "n out of d", computed live by a SQL view):

| Figure | Result |
|---|---|
| Contacts with a usable email | 197 of 260 (75.8%) |
| Contacts with marketing consent | 104 of 260 (40.0%) |
| Duplicates found and merged | 410 of 670 source rows (61.2%) |
| Source rows left unresolved (waiting for review) | 22 of 670 (3.3%) |
| Contacts with no interaction in 24 months | 0 of 260 (0.0%) |
| Contacts reachable by no channel | 156 of 260 (60.0%) |

Two honest notes. **The 24-month figure is 0% because every invented interaction is recent**: the measure works, this data
has nothing old enough to trip it. And **consent is the real ceiling**: only 40% of contacts opted in, so growing that is
worth more than any message.

---

## What it does not do

- It does not send email. It produces a minimal CSV (`email, first_name, contact_id`, one row per address) for a sending tool.
- The public site is **read-only**. You can look and test rules; you cannot change saved data.
- The journey is specified and counted live, but it is far too small to prove an effect (you would need roughly 340 people
  per arm). The activation page says so.
- It does not enforce a "no more than one email every 14 days" limit, because it does not record campaigns sent.

---

## For whoever maintains it

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind), Supabase (Postgres), deployed on Vercel.

**Where things live**

| Path | What |
|---|---|
| `lib/identity/normalize.ts`, `resolve.ts` | The identity rule: pure functions with tests. |
| `lib/segments/engine.ts` | Segment rules and the forced consent filter. |
| `lib/segments/journey.ts` | The journey definition and the control-group split. |
| `supabase/schema.sql`, `supabase/migrations/` | The database. SQL views hold everything derived. |
| `scripts/` | Data generator, loader and the resolver. |
| `data/` | The invented CSVs, the ground truth, and the latest resolution report. |
| `docs/data-model.md` | The data model in full. |
| `AI_LOG.md` | How AI was used, what it got wrong, and what was fixed by hand. |

**Run it yourself**

```bash
npm install
# create .env.local with NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (server-only: never expose it)
# in Supabase's SQL editor run, in order: supabase/schema.sql, then migrations 003 and 005 (see the header of schema.sql)
npm run data:load       # raw CSVs into the source tables
npm run data:resolve    # identity resolution (add -- --dry-run to only print the report)
npm test                # 34 tests
npm run dev
```

The resolver is **idempotent**: running it twice gives the identical database (checked with a fingerprint).

**Security:** row-level security is on for every table with no policies, so the public key reads nothing. The app reads
through the server with a secret key that never reaches the browser (`server-only` makes the build fail if it ever tries).
