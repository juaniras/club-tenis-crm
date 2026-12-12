import type { Audience } from "@/lib/segments/engine";

/** How a segment shrinks from "meets the rules" to "can actually be contacted". Always shows every step. */
export function Funnel({ a }: { a: Audience }) {
  const steps = [
    { label: "Meet the rules", n: a.matched.length, note: "" },
    { label: "No marketing consent", n: -a.noConsent, note: "opted out or never asked" },
    { label: "No usable email", n: -a.noEmail, note: "cannot be reached by email" },
    { label: "Shared email address", n: -a.sharedEmail, note: "family address: cannot tell who consented" },
  ];
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4">
      <table className="w-full text-sm">
        <tbody>
          {steps.map((s) => (
            <tr key={s.label} className="border-b border-stone-100 last:border-0">
              <td className="py-1.5">{s.label} {s.note && <span className="text-xs text-stone-400">· {s.note}</span>}</td>
              <td className="py-1.5 text-right tabular-nums">{s.n > 0 ? s.n : s.n === 0 ? "0" : `−${-s.n}`}</td>
            </tr>
          ))}
          <tr>
            <td className="pt-2 font-semibold">Audience (people who can be emailed)</td>
            <td className="pt-2 text-right text-lg font-semibold tabular-nums">{a.people.length}</td>
          </tr>
          <tr>
            <td className="text-xs text-stone-500">Distinct email addresses to send to</td>
            <td className="text-right text-xs tabular-nums text-stone-500">{a.uniqueEmails}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
