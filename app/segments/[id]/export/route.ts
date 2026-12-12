import { audience, toCsv, validate } from "@/lib/segments/engine";
import { loadRows, loadSegment } from "@/lib/segments/load";

/** CSV of one SAVED segment, for a campaign tool. Only email, first name and id: no spend, city or level. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  const seg = Number.isInteger(id) && id > 0 ? await loadSegment(id) : null;
  if (!seg) return new Response("Segment not found", { status: 404 });
  const v = validate(seg.criteria);
  if (!v.ok) return new Response(`Invalid segment: ${v.error}`, { status: 422 });
  const a = audience(await loadRows(), v.def);
  const slug = seg.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return new Response(toCsv(a.people), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="segment-${id}-${slug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
