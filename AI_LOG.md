# AI log

## 1. How AI was used

- **Tool:** Claude Code (Claude desktop app), one long working conversation, from the brief to the deployed site.
- **Division of work:** the AI wrote the code, the SQL, the invented-data generator and the documents; I chose the business,
  made the product decisions the AI put in front of me, created the accounts and ran every step that needed my own accounts
  (GitHub login, Supabase, Vercel, pasting SQL, setting environment variables, rotating the secret key).
- **What I did not do:** I did not write the code line by line. I can say what each part does and why, and the video
  explains the identity rule from memory; see section 5.

## 2. What I asked for

The prompts were mostly short approvals of proposals the AI laid out in plain language. The ones that steered the project:

| What I said | What it decided |
|---|---|
| Attached the brief and the technical guide; "is this enough or do you need something else?" | Scope: eight core requirements, four screens, deliverables. |
| "I like the padel one, but let's do a tennis club instead" | The business: a tennis club with three sources (bookings, shop, classes). |
| "Yes, both proposals" | The identity rule and how families sharing an email are handled. |
| "Yes, agreed" (name-compatibility rule) | The name rule, later made stricter (see error 2). |
| "Yes, go ahead" (lifecycle rules, 180 days) | The four stages and the reference date. |
| "English" for the app and documents | Everything the grader reads is in English. |
| "Yes, start" for segments, data quality, the journey, the model page | The remaining screens, in that order. |

The ideas that were mine: the business (the AI's example was a padel club and I asked for a tennis club instead), the
decision to build a full CRM around it, and each yes or no on the proposals above. The AI set out the steps and wrote the
format and the code. I did not know the subject at the start, so several of my messages were questions rather than
instructions: what each screen was for, what this AI log is for, and whether the project was ready to hand in. I also
asked for the whole thing to be explained to me in plain language and with screenshots before recording the video.

## 3. What the AI got wrong, with confidence, and how it was caught

Each of these was stated or built as if it were fine.

| # | What went wrong | How it was caught | Fix |
|---|---|---|---|
| 1 | **Identity pass 2 was too cautious.** The first version compared each no-email row against contacts one by one, so a person with two class sign-ups saw *themself* as "several matching contacts" and refused to merge. 88 pairs went to the review queue and coverage was 79.1%. | The generator knows the true answer. Grading the resolver against `ground_truth.json` showed 223 missed pairs where only ~50 were expected. Unit tests had passed. | Rewrote pass 2 to group the no-email rows together first, then look for the one compatible contact. Review queue fell to 21 pairs; coverage rose to 95.1%; false merges stayed at 0. |
| 2 | **The name rule I had approved was wrong.** I agreed to "names that differ by 2 letters or fewer are compatible". The AI noticed while implementing that *Ana* and *Eva* differ by 2 letters and are different people. | Caught while writing the function, before it shipped, by checking the rule against short names. | Tolerance now scales with length: none under 5 letters, 1 from 5, 2 from 8. I was told about the change in general terms and the exact thresholds only afterwards. |
| 3 | **A unique constraint on email contradicted the family case.** The first schema made `email_norm` unique, while the same document said a parent's email can legitimately belong to several people. | Reasoning about the invented families before writing the resolver; the schema and the rule could not both be true. | Replaced the constraint with a partial unique index that applies only when the email is not marked shared. The database still guarantees the rule everywhere else. |
| 4 | **A unit test asserted something false.** It expected *Carlos* and *Carlso* to be compatible. A swapped pair of letters counts as two edits, not one. | The test failed. | The test was wrong, not the code. Changed the example to *Carlo*. |
| 5 | **Used a Next.js feature that this version rejects.** Every page returned HTTP 500 because the AI added `export const dynamic = "force-dynamic"`, which is not allowed when Cache Components is on in Next.js 16. | Starting the app locally and reading the server log; the error named the exact line. | Removed it and put the live-data part of each page inside `<Suspense>`. |
| 6 | **The AI assumed saving a file worked.** It told me to paste the Supabase secret key into `.env.local` in Notepad. The file on disk still held the placeholder. | Reading the file on disk instead of trusting that it was saved. | Placed the key from the clipboard with a script that checks its shape and never prints it. |
| 7 | **An invalid key name.** I was told to name the new secret key `crm-server-2`; Supabase accepts only lower-case letters, digits and underscores. | My screenshot showed the validation error. | `crm_server_2`. |
| 8 | **The schema file drifted from the database.** After the lifecycle stage became a SQL view, `schema.sql` still declared a `lifecycle_stage` column. Anyone rebuilding from the file would get a different model. | Re-reading the schema before writing the data-model document. | Removed the column and documented the exact rebuild order in the file header. |
| 9 | **A secret leaked in a screenshot.** A screenshot of my Notepad window showed the full Supabase secret key. | The AI saw it in the image and said so immediately. | Created a new key, moved the app and Vercel to it, deleted the old one. Verified that the key never appears in the git history. |

## 4. How results were checked (so the numbers can be trusted)

- **Ground truth.** The data is generated, so the true identity of every row is known. The resolver is graded against it
  (1,014 correct pairs, 0 false merges, 52 missed). The report is regenerated by `npm run data:resolve`.
- **Independent recomputation.** The segment funnels (18 and 6), the six quality figures and the journey entrants were each
  recomputed with a separate script that does not use the app's code, and matched exactly.
- **Idempotence.** Running the resolver twice produced the same database fingerprint.
- **Tests:** 34 automated tests, including one proving that consent cannot be used as a rule.
- **Secret scan.** The git history contains no secret key.

## 5. What I fixed or decided by hand

I did not edit the code by hand. My own contribution was the decisions below and the steps on my accounts.

- The shared-email exclusion from audiences (see below) was the AI's proposal. I kept it.
- Decisions that were mine, because the AI asked and I answered: tennis club as the business; name-compatibility rule; the 180-day lifecycle threshold; English as the language.
- Steps done by me on my own accounts: GitHub login, creating the Supabase and Vercel projects, running the SQL, setting the two environment variables, deleting the old secret key.

**A decision I confirmed.** Contacts who share an email address (families) are excluded from every audience, because we
cannot tell which family member consented. The AI proposed this; it removes 1 person from each of the two saved segments.
The alternative was to include them once per address. I decided to keep the exclusion: with a shared address, a "yes"
from one person must not be treated as a "yes" from the others.
## 6. What I learned

I started this project without knowing what a CRM was for. By the end I can explain the identity rule and the consent
filter without looking at the code. What I took from it:

- Passing tests did not mean the identity rule was good. The ground truth found a 16-point coverage gap that every test had missed.
- "A wrong merge is worse than a duplicate" is a business rule, not a technical one, and it drives the whole design.
- Consent has to be enforced in one place that cannot be bypassed, not remembered by each screen.
- An AI will describe a file as saved, a key as pasted or a rule as equivalent without having checked. Reading the result is the work.

## 7. Where I would not trust the AI without checking

- Anything it reports as "done" about a file or a setting on my machine.
- Version-specific framework behaviour (error 5).
- Edge cases in rules I approved in one line (error 2).
- Numbers: every figure on the site was recomputed independently before it went into a document.
