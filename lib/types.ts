export type Stage = "prospect" | "customer" | "repeat" | "lapsed";

/** One row of the `contact_overview` view: the person plus everything derived from their interactions. */
export type ContactOverview = {
  contact_id: number;
  email_norm: string | null;
  phone_norm: string | null;
  first_name: string | null;
  last_name: string | null;
  city: string | null;
  consent_marketing: boolean;
  consent_source: string | null;
  consent_date: string | null;
  playing_level: string | null;
  shared_email: boolean;
  needs_review: boolean;
  merged_into: number | null;
  created_at: string;
  interaction_count: number;
  paid_count: number;
  total_spend_eur: number;
  first_paid_at: string | null;
  last_paid_at: string | null;
  last_interaction_at: string | null;
  lifecycle_stage: Stage;
  can_email: boolean;
};

export type Interaction = {
  interaction_id: number;
  contact_id: number;
  occurred_at: string;
  type: "booking" | "purchase" | "class_signup";
  amount_eur: number | null;
  channel: string | null;
  source_name: "bookings" | "shop" | "classes";
  source_row_id: string;
};

export type SourceLink = {
  link_id: number;
  contact_id: number;
  source_name: "bookings" | "shop" | "classes";
  source_row_id: string;
  match_method: string;
  match_score: number | null;
};

export type ReviewItem = {
  review_id: number;
  contact_id_a: number;
  contact_id_b: number;
  reason: string;
  status: string;
};
