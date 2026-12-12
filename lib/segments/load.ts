import "server-only";
import { db, fetchAll } from "../db";
import type { Row } from "./engine";

const COLUMNS =
  "contact_id,first_name,last_name,email_norm,city,playing_level,lifecycle_stage,paid_count,total_spend_eur,interaction_count,first_paid_at,last_paid_at,last_interaction_at,consent_marketing,shared_email";

/** Every live contact with its derived attributes. ~260 rows, so segments are evaluated live on each request. */
export const loadRows = () => fetchAll<Row>("contact_overview", COLUMNS, "contact_id");

/** Contact ids that appear in a pending identity review: they might be duplicates, so journeys skip them. */
export async function loadReviewIds(): Promise<Set<number>> {
  const { data, error } = await db().from("review_queue").select("contact_id_a,contact_id_b").eq("status", "pending");
  if (error) throw new Error(error.message);
  return new Set((data ?? []).flatMap((r) => [r.contact_id_a as number, r.contact_id_b as number]));
}

export type SegmentRecord = { segment_id: number; name: string; description: string | null; criteria: unknown };

export async function loadSegments(): Promise<SegmentRecord[]> {
  const { data, error } = await db().from("segment").select("*").order("segment_id");
  if (error) throw new Error(error.message);
  return (data ?? []) as SegmentRecord[];
}

export async function loadSegment(id: number): Promise<SegmentRecord | null> {
  const { data, error } = await db().from("segment").select("*").eq("segment_id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as SegmentRecord) ?? null;
}
