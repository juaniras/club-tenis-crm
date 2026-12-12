import { db } from "@/lib/db";

// Called once a day by a Vercel cron job (see vercel.json). Supabase's free plan pauses a project after about a week
// without activity, which would take the public site down; one tiny read per day keeps it awake.
// It returns no data about people: only whether the database answered.
export async function GET() {
  const { count, error } = await db().from("contact").select("*", { count: "exact", head: true });
  if (error) return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return Response.json({ ok: true, checked: new Date().toISOString(), database: count !== null }, { headers: { "Cache-Control": "no-store" } });
}
