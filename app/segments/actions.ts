"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { validate } from "@/lib/segments/engine";

// The public site has no login, so saving is deliberately limited: only a validated RULE is stored (never people),
// the two starter segments are protected, and at most MAX_USER segments are kept: the oldest one is dropped to make room.
const SEED_NAMES = ["Win-back: lapsed regulars", "Second-visit nudge: one-time customers"];
const MAX_USER = 10;

export async function saveSegment(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  const def = String(formData.get("def") ?? "");
  const back = (msg: string) => redirect(`/segments?error=${encodeURIComponent(msg)}`);

  if (name.length < 3) return back("Give the segment a name of at least 3 characters.");
  if (SEED_NAMES.includes(name)) return back("That name belongs to a starter segment. Choose another.");
  let parsed: unknown;
  try { parsed = JSON.parse(def); } catch { return back("The rule is not valid JSON."); }
  const v = validate(parsed);
  if (!v.ok) return back(v.error);

  const { data: existing, error: e1 } = await db().from("segment").select("segment_id,name").order("segment_id");
  if (e1) throw new Error(e1.message);
  const mine = (existing ?? []).filter((s) => !SEED_NAMES.includes(s.name as string));
  const surplus = mine.length - (MAX_USER - 1);
  if (surplus > 0) {
    const drop = mine.slice(0, surplus).map((s) => s.segment_id as number);
    const { error } = await db().from("segment").delete().in("segment_id", drop);
    if (error) throw new Error(error.message);
  }

  const { data, error } = await db()
    .from("segment")
    .insert({ name, description: "Saved from the interface.", criteria: v.def })
    .select("segment_id")
    .single();
  if (error) throw new Error(error.message);
  redirect(`/segments/${data.segment_id}`);
}
