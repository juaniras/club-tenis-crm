# Data model · Club de Tenis CRM

> All data in this project is invented. No real person, email or phone number appears in any file or commit.
> The same content is shown inside the app at `/data-model`.

## 1. What is a customer?

A **person** (a player or member), customer or prospect, stored in one table: `contact`. There is no household or
company entity on purpose. A parent who books courts for their children is exactly the "several people, one email"
case that the identity rule must not merge blindly, so it is handled in the rule (see section 5) and not hidden by
modelling a family.

## 2. The three sources

Each source has its own identifier and its own idea of who a person is. None of them is trusted as the key.

| Source table | One row is | Its own id | What it carries | What it lacks |
|---|---|---|---|---|
| `source_bookings` | a court booking (web) | `booking_id` | name, email, phone, city, court, date, price, marketing opt-in | |
| `source_shop` | a shop or café ticket | `ticket_id` | email, date, product, amount | name, phone, consent |
| `source_classes` | a class or academy sign-up | `signup_id` | name, mobile, city, level, plan, amount, marketing opt-in | **email** |

Raw rows are stored exactly as they arrived (text, with stray spaces, odd capitals and phones typed in the name
field). Nothing is cleaned or de-duplicated at source: cleaning happens in a separate step that returns "unknown"
instead of guessing. Each source table has an internal `src_row_id`, because exact duplicate rows repeat the source id.

## 3. Tables

| Table | Purpose |
|---|---|
| `contact` | One row per person. `contact_id` is minted by the CRM. `email_norm` and `phone_norm` are search attributes, never keys. Holds consent (`consent_marketing`, `consent_source`, `consent_date`), `playing_level`, `shared_email`, `needs_review` and `merged_into` (the trail of a "dead" id). |
| `contact_source_link` | Which source row became which person, with `match_method` (the rule) and `match_score`. A source row resolves to at most one contact (unique). |
| `interaction` | Everything a person did: booking, purchase or class sign-up, with date, amount, channel and source. |
| `review_queue` | Pairs the rule could not decide. They are **not** merged; a person decides. |
| `segment` | A segment as a JSON definition. Only the rule is stored, never the people. |
| `source_bookings`, `source_shop`, `source_classes` | The raw sources. They never point at `contact` directly, only through `contact_source_link`. |

Two SQL **views** hold everything that is derived, so nothing derived can go stale:

| View | Purpose |
|---|---|
| `contact_overview` | `contact` + recency, frequency and value (see section 4) + the lifecycle stage. |
| `data_quality` | The six data-quality figures, each with numerator and denominator. |

## 4. Derived attributes (computed, never typed in)

All of them come from `interaction`, in `contact_overview`. The reference date is **2026-12-10** (the last date in the
invented data), so every number on screen is reproducible.

| Attribute | Definition |
|---|---|
| Frequency | `paid_count`: interactions with an amount above zero. A free trial class is not a payment. |
| Value | `total_spend_eur`: sum of all payments. |
| Recency | `last_paid_at`, `last_interaction_at`; the app also derives *days since*. |
| Lifecycle stage | **prospect**: no payment yet. **customer**: exactly one payment, within 180 days. **repeat**: two or more payments, the last within 180 days. **lapsed**: has paid, but the last payment is over 180 days old. |
| Can email | consent is "yes" **and** a usable email exists. |

Why a derived stage instead of a stored one: a stored stage would be correct only on the day it was written.

## 5. Relationships, in words

- A contact has many interactions; an interaction belongs to exactly one contact.
- A contact has many source links; a source row resolves to at most one contact.
- A review item points at two contacts that might be the same person.
- A segment belongs to nobody: it is a rule evaluated against all contacts.

## 6. The identity rule

Six steps (pass 0 to pass 5), from most to least reliable. A row resolved by an earlier pass is never reconsidered. Running the whole
thing twice gives the same result (checked: identical fingerprint of the database).

| Pass | Rule | Result | Confidence |
|---|---|---|---|
| 0 | Exact duplicate row (same id, same content) | Folded onto the first copy | Certain |
| 1 | Same normalised email | Merged, unless first names are clearly different | High |
| 2 | No email, same normalised phone | Merged (a phone shared by several contacts goes to review) | High |
| 3 | Same phone, different emails, compatible names | Merged **and flagged** `needs_review` | Medium |
| 4 | Same name and same city, nothing else in common | **Not merged**, sent to the review queue | Low |
| 5 | Nothing matches | Its own contact | n/a |

How values are normalised before comparing:

- **Email:** trimmed, lower-case, `+tag` removed. Dots are *not* touched (not equivalent at every provider). Invalid becomes unknown.
- **Phone:** Spanish mobiles only (9 digits starting with 6 or 7); `+34`, `0034`, spaces and dashes removed.
- **Name:** lower-case, no accents; a "name" containing digits (a phone typed in the name field) becomes unknown.
- **Names compatible?** Only first names are compared. Unknown is compatible with anything. A small typo is tolerated only in longer names, so *Ana* and *Eva* are never confused.
- **Dates:** `yyyy-mm-dd` or `dd/mm/yyyy`, never read month-first.

## 7. Decisions and why

| Decision | Reason |
|---|---|
| Email is an attribute, not the key | People change it, share it, or leave it blank. |
| A wrong merge is worse than a duplicate | A false merge sends one person's data to another; a duplicate only costs a double count. So doubtful pairs wait for a human. |
| Same email, clearly different first names: do not merge | A parent booking for their children. |
| Shared-email contacts are excluded from every audience | We cannot tell which family member gave consent. |
| A unique index on email applies only when the email is not shared | A plain `UNIQUE` would forbid the family case; this way the database still guarantees the rule everywhere else. |
| Consent is not a rule the user can set | It is applied at the bottom of every audience; a rule that mentions it is rejected. |
| Consent is three states: opted in, opted out, never asked | "Never asked" must not be confused with "said no". |
| Lifecycle is derived, in a view | It cannot go stale. |
| Segments store the rule | A stored list of people would be wrong the moment anyone opted out. |

## 8. Known limits

- **Identity coverage is 95.1%, not 100%.** Against the generator's ground truth: 1,014 correct pairs, 0 false merges,
  52 missed pairs. The missed ones are people with no key in common (shop and class records only) and look-alike pairs
  that go to review. See `data/resolution_report.md`.
- **No 24-month-inactive contacts exist** in this data (all invented interactions are recent), so that quality figure is 0%.
- **`contact_id` stability.** Ids are assigned 1..n in a fixed order on each run, so they are stable between runs of the same data; they would shift if the source data changed.
- **The database sequence does not advance** past the ids written by the resolver; a future insert path must account for that.
- **The public site has no login, so editing is limited on purpose.** Anyone can define and save a segment rule (the two starter segments are protected, only the 10 most recent are kept) but nobody can change contacts or consent.
- **`merged_into` is empty today.** The trail for a "dead" ID exists and the contact page honours it (an old ID redirects to the survivor), but the resolver runs in one batch, so IDs are minted after merging and none die. A screen that resolves the review queue would be the first thing to create dead IDs.
