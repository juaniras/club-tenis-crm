import Link from "next/link";

const SCREENS = [
  { href: "/contacts", title: "Contacts", text: "One row per person, with stage, consent and spend. Open anyone to see why the CRM thinks several rows are one person." },
  { href: "/segments", title: "Segments", text: "Saved rules, not lists. Every count shows how consent, email and shared addresses shrink it." },
  { href: "/quality", title: "Data quality", text: "Six numbers that say how far to trust the data, each with its denominator." },
  { href: "/activation", title: "Activation plan", text: "A journey with its trigger, who enters, who is excluded and the control group." },
  { href: "/identity", title: "Identity rule", text: "The written rule that decides when two rows are the same person, with the count per pass." },
  { href: "/data-model", title: "Data model", text: "Tables, keys, relationships and the identity rule on one page." },
];

export default function Home() {
  return (
    <div className="max-w-4xl space-y-10">
      <section>
        <p className="text-sm font-medium uppercase tracking-wide text-stone-500">Club de Tenis · a CRM built around one person</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Why this club needs a single source of truth</h1>
        <p className="mt-4 text-lg leading-relaxed text-stone-800">
          A tennis club knows its members through three systems that never talk to each other: the court-booking site, the
          shop till and the class sign-up sheets. The same player is a different record in each one, with another email, a typo
          in the name, or only a phone number, so the club cannot say how many members it really has, who books courts but never
          takes a class, or who has gone quiet. Worse, it cannot say who agreed to be emailed, because only two of the three
          systems ever asked. Without one identifier per person, a consent record that follows that person, and the history of
          everything they did, every campaign is a guess and every opt-out is a risk.
        </p>
        <p className="mt-3 text-sm text-stone-500">All names, emails and phone numbers in this app are invented.</p>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">What is inside</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {SCREENS.map((s) => (
            <Link key={s.href} href={s.href} className="rounded-lg border border-stone-200 bg-white p-4 hover:border-stone-400">
              <div className="font-medium">{s.title} →</div>
              <div className="mt-1 text-sm text-stone-600">{s.text}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
