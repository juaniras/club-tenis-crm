# Club de Tenis CRM

A small CRM for a **fictional tennis club**, built to answer one question a marketing manager actually asks:

> *"Who can I email today, and why them?"*

**Live app:** https://club-tenis-crm.vercel.app (public, no login)
**All data is invented.** Every name, email and phone number is generated. Nothing real is in the repository or the site.

---

## Why this club needs a single source of truth

A tennis club knows its members through three systems that never talk to each other: the court-booking site, the shop
till and the class sign-up sheets. The same player is a different record in each one, with another email, a typo in the
name, or only a phone number, so the club cannot say how many members it really has, who books courts but never takes a
class, or who has gone quiet. Worse, it cannot say who agreed to be emailed, because only two of the three systems ever
asked. Without one identifier per person, a consent record that follows that person, and the history of everything they
did, every campaign is a guess and every opt-out is a risk.

## The problem in numbers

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

## The model in one diagram

```mermaid
erDiagram
    CONTACT ||--o{ INTERACTION : "did"
    CONTACT ||--o{ CONTACT_SOURCE_LINK : "was resolved from"
    CONTACT ||--o{ REVIEW_QUEUE : "might be the same as"
    SOURCE_BOOKINGS ||--o| CONTACT_SOURCE_LINK : "one row, at most one link"
    SOURCE_SHOP ||--o| CONTACT_SOURCE_LINK : "one row, at most one link"
    SOURCE_CLASSES ||--o| CONTACT_SOURCE_LINK : "one row, at most one link"
    CONTACT {
        bigint contact_id PK "minted by the CRM"
        text email_norm "attribute, not a key"
        text phone_norm "attribute, not a key"
        bool consent_marketing
        bigint merged_into "trail of a dead id"
    }
    SEGMENT {
        bigint segment_id PK
        jsonb criteria "a rule, never people"
    }
```

Lifecycle, recency, frequency, value and the quality figures are **SQL views** over these tables, so nothing derived can go stale.
`SEGMENT` stands alone: it is a rule evaluated against everyone.

## How it decides "same person"

The CRM mints the ID; email and phone are only matching keys. Rows are compared in passes, strongest evidence first, and
a row settled by an earlier pass is never reconsidered:

1. **Same email** (cleaned) → same person, unless the first names clearly differ (a parent booking for a child).
2. **No email, same phone** → same person.
3. **Same phone, different emails** → same person, but **flagged for a human to check**.
4. **Same name and city, nothing else in common** → **not merged**: it goes to a review queue.
5. **Nothing matches** → a person of their own. Those are not failures: they are the size of the problem.

(Pass 0, before these, folds exact duplicate rows onto the first copy.)

**Of 670 source rows**, the counts per pass are:

| Pass | Rows | |
|---|---|---|
| 0 · exact duplicate folded | 15 | 2.2% |
| 1 · same email | 432 | 64.5% |
| 2 · no email, same phone | 98 | 14.6% |
| 3 · same phone, different emails (merged, flagged) | 12 | 1.8% |
| 4 · queued for review, **not merged** | 22 | 3.3% |
| 5 · nothing matched: own contact | 91 | 13.6% |

These counts are also shown live on the [Identity rule](https://club-tenis-crm.vercel.app/identity) page.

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
- The public site has no login, so what you can change is deliberately small: you can define and save a segment (only the
  validated rule is stored, the two starter segments are protected, and only the 10 most recent are kept). You cannot edit
  contacts or consent.
- The journey is specified and counted live, but it is far too small to prove an effect (you would need roughly 340 people
  per arm). The activation page says so.
- It does not enforce a "no more than one email every 14 days" limit, because it does not record campaigns sent.

---

## What I would build next

1. **A screen to resolve the review queue** (merge, or confirm "different people"), with the dead ID kept pointing at the
   survivor. Today the 21 pairs are listed, not resolved.
2. **Re-permission campaigns** for the 60% of contacts who are unreachable, which is the biggest lever in the data.
3. **A record of campaigns sent**, so the journey can enforce a frequency cap and measure the control group for real.
4. **Real history**: contacts older than 24 months, so the inactivity figure means something.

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
