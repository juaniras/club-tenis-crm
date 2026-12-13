# Video script · 3 minutes · the identity rule, from memory

> Private working note. The goal of the video is to show that **you understand the rule**, with the code closed.
> Do not read this aloud: learn the cheat card (section 2), say each beat in your own words, and use the full text only
> to check you did not forget a step. Short sentences. If you say it differently, that is better.

## 1. What to have open before you record

Open these in browser tabs, in this order, and nothing else on screen (close email, notifications, the code editor):

| Tab | Address (after `https://club-tenis-crm.vercel.app`) | Used at |
|---|---|---|
| 1 | `/contacts` | 0:00 |
| 2 | `/contacts/18` (Patricia Torres: one row from each of the three sources) | 0:20 |
| 3 | `/identity` | 1:00 |
| 4 | `/contacts/104` (Clara Cano: one email shared by three family members) | 1:50 |
| 5 | `/contacts/33` (Inés Díaz: the "possibly the same person" box) | 2:10 |
| 6 | `/quality`, and `/segments` for the 49 → 18 line | 2:15 |

## 2. The cheat card: the six passes

Say them in this order. Memorise the **last word** of each:

| Pass | Evidence | Result |
|---|---|---|
| 0 | exact copy of a row | **fold** it |
| 1 | same email, cleaned | **merge** |
| 2 | no email, same phone | **merge** |
| 3 | same phone, different emails | merge and **flag** |
| 4 | same name and city, nothing else | **don't merge: ask a person** |
| 5 | nothing matches | **own contact** |

Two ideas that hold it all together:
1. **The CRM makes its own ID.** Email is only an attribute.
2. **A wrong merge is worse than a duplicate.**

## 3. The script (about 400 words, about 3 minutes)

**0:00 · The problem** (tab 1) · *El problema*
"A tennis club knows its members through three systems: court bookings, the shop and class sign-ups. The same person can
be in all three, and none of them shares an ID. This is the CRM I built with an AI assistant, and I am going to explain the
decisions behind it, starting with the rule that decides who is the same person."

**0:20 · The principle** (tab 2) · *El CRM crea su propio ID*
"First principle: the CRM mints its own ID. Email is only an attribute, because people change it, share it or leave it
blank. Each source keeps its own ID, and a link table records which row became which person, and by which rule. Here is
Patricia Torres, ID 18. Three rows, one from each system. At the bottom you can see each row exactly as it arrived, and the
rule that joined it."

**1:00 · The rule** (tab 3) · *Las pasadas, de más a menos fiable*
"The rule works in passes, strongest evidence first, and a row settled earlier is never reconsidered. Zero: an exact
duplicate is folded away. One: same email, after cleaning it. Two: no email, same phone; class sign-ups have no email, so
this is how they join. Three: same phone, different emails. I merge, but flag it for a human. Four: same name and city and
nothing else. I do not merge; it goes to a review queue. Five: nothing matches, so it is its own contact."

**1:40 · What it refuses to merge, and why** (tab 4, then 5) · *Un error al fusionar es peor que un duplicado*
"A wrong merge is worse than a duplicate. A duplicate only double-counts someone. A wrong merge gives one person's history,
and their consent, to another. Here is a family: one email, three different first names. Same email, not merged. And
Inés Díaz in Alcobendas, twice: same name, same city, different phones. One person or two? The CRM does not guess. It asks
a human."

**2:15 · One number from the quality panel** (tab 6: `/quality`) · *Un número y qué hacer*
"One number from the data quality panel: only 104 of 260 contacts, 40 percent, have agreed to marketing, so 60 percent are
unreachable. The business should not write a better email. It should run a re-permission campaign, and ask for consent at
the court booking form and the class sign-up. Consent is also why this win-back segment starts at 49 people and only 18
can be emailed. That filter cannot be switched off."

**2:50 · Close** · "One ID, evidence in order, and when in doubt, ask."
## 4. Numbers to keep in your head

| What | Number |
|---|---|
| Source rows | 670 (from three systems) |
| Real people / CRM contacts | 239 / 260 |
| False merges | 0 |
| Coverage | 95.1% |
| Review queue | 21 pairs |
| Win-back segment | 49 → 18 emailable |
| Contacts with marketing consent | 40% (104 of 260) |

## 5. Questions you should be able to answer (a grader may ask)

1. **Why not use email as the ID?** People change it, share it, or leave it blank. Class sign-ups have no email at all.
2. **Why is a wrong merge worse than a duplicate?** A duplicate double-counts; a wrong merge mixes histories and can send a message to someone who never consented.
3. **Why does pass 3 merge but also flag?** Same phone is strong evidence but not proof (a family phone). Merging keeps the data together; the flag asks for a check.
4. **What happens if someone opts out?** Nothing is deleted. Their consent becomes "no" and the audience filter removes them the next time any segment is counted.
5. **Why are shared-email contacts left out of audiences?** We cannot tell which family member consented. *(If you change this decision, change this answer.)*
6. **What would you do with more time?** A screen to resolve the review queue, and real data with 24-month-old contacts.

## 6. Recording on Windows

1. **Easiest:** open the browser with tab 1, press **Win + Alt + R** (Xbox Game Bar) to start and stop. It records the active window and the microphone. Clips go to `Videos\Captures`.
2. Check the microphone first with a 10-second test and play it back.
3. Do two or three takes. Aim for **2:45 to 3:00**: the brief says 3 minutes, so do not go over.
4. Keep the browser zoom at 110 to 125% so the text is readable in the video.
5. Check how the brief asks you to submit the video (file or link) before choosing where to upload it.
