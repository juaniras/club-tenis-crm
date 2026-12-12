import type { ContactOverview } from "./types";

const eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
export const money = (n: number | null | undefined) => (n == null ? "–" : eur.format(Number(n)));

/** 'YYYY-MM-DD' from a timestamp string. */
export const day = (t: string | null | undefined) => (t ? t.slice(0, 10) : "–");
/** 'YYYY-MM-DD HH:MM' from a timestamp string. */
export const dayTime = (t: string | null | undefined) => (t ? t.slice(0, 16).replace("T", " ") : "–");

export const fullName = (c: Pick<ContactOverview, "first_name" | "last_name">) =>
  [c.first_name, c.last_name].filter(Boolean).join(" ") || null;

/** Whole days between a timestamp and the CRM reference date (2026-12-10, same as crm_as_of() in SQL). */
export const AS_OF = "2026-12-10";
export const daysSince = (t: string | null | undefined) =>
  t ? Math.floor((Date.parse(AS_OF) - Date.parse(t.slice(0, 10))) / 86400000) : null;

export const SOURCE_LABEL = { bookings: "Court bookings", shop: "Club shop", classes: "Class sign-ups" } as const;
export const TYPE_LABEL = { booking: "Court booking", purchase: "Shop purchase", class_signup: "Class sign-up" } as const;
