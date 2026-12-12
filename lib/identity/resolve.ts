// Resolución de identidad: decide qué filas de origen son la misma persona.
// Función PURA (sin base de datos): recibe las filas crudas, devuelve contactos, enlaces,
// interacciones y cola de revisión. Determinista e idempotente: mismas filas → mismo resultado.
//
// Pasadas, de la señal más fuerte a la más débil. Una fila resuelta por una pasada anterior
// no se reconsidera. Cada fila acaba con UNA etiqueta (match_method) en contact_source_link.
//   0  Duplicado exacto (misma fila repetida)                           → se pliega sobre la primera copia
//   1  Mismo email normalizado                                           → fusiona (alta)
//      · salvo que los nombres sean claramente distintos (familia)       → NO fusiona, cola de revisión
//   2  Sin email, mismo teléfono normalizado                             → fusiona (alta)
//      · si el teléfono coincide con VARIOS contactos o el nombre choca  → NO fusiona, cola de revisión
//   3  Mismo teléfono, emails distintos (y nombres compatibles)          → fusiona y marca (media)
//   4  Mismo nombre + misma ciudad, sin email ni teléfono en común       → NO fusiona, cola de revisión (baja)
//   5  Nada coincide                                                     → contacto propio (se cuenta)

import {
  normEmail, normPhone, normName, parseDateTime, parseAmount, namesCompatible,
} from './normalize.ts';

export type SourceName = 'bookings' | 'shop' | 'classes';

export type RawBooking = {
  src_row_id: number; booking_id: string; player_name: string; email: string; phone: string; city: string;
  court: string; booked_at: string; price_eur: string; marketing_optin: string;
};
export type RawShop = {
  src_row_id: number; ticket_id: string; customer_email: string; sold_at: string; product: string; amount_eur: string;
};
export type RawClass = {
  src_row_id: number; signup_id: string; full_name: string; mobile: string; city: string; level: string;
  plan: string; signed_up_on: string; amount_eur: string; marketing_optin: string;
};

/** Una fila de origen ya normalizada. Los valores originales siguen en las tablas source_*. */
export type Rec = {
  key: string; source: SourceName; id: number;
  email: string | null; phone: string | null; name: string | null; rawName: string | null;
  city: string | null; rawCity: string | null; when: string | null;
  optin: 'yes' | 'no' | null; amount: number | null; level: string | null; content: string;
};

export type Label =
  | 'pass0_exact_duplicate' | 'pass1_email' | 'pass2_phone'
  | 'pass3_phone_flag' | 'pass4_review_queued' | 'pass5_unique';

export type ContactOut = {
  contact_id: number; email_norm: string | null; phone_norm: string | null;
  first_name: string | null; last_name: string | null; city: string | null;
  consent_marketing: boolean; consent_source: string | null; consent_date: string | null;
  playing_level: string | null; shared_email: boolean; needs_review: boolean;
};
export type LinkOut = {
  contact_id: number; source_name: SourceName; source_row_id: number; match_method: Label; match_score: number | null;
};
export type InteractionOut = {
  contact_id: number; occurred_at: string; type: 'booking' | 'purchase' | 'class_signup';
  amount_eur: number | null; channel: string; source_name: SourceName; source_row_id: number;
};
export type ReviewOut = { contact_id_a: number; contact_id_b: number; reason: string };

export type ResolveResult = {
  contacts: ContactOut[]; links: LinkOut[]; interactions: InteractionOut[]; reviews: ReviewOut[];
  counts: {
    source_rows: number; unique_rows: number; contacts: number;
    by_label: Record<Label, number>; reviews_by_reason: Record<string, number>;
    shared_email_contacts: number; flagged_contacts: number; rows_without_usable_date: number;
  };
};

const SCORE: Record<Label, number | null> = {
  pass0_exact_duplicate: 1, pass1_email: 1, pass2_phone: 0.95, pass3_phone_flag: 0.7,
  pass4_review_queued: 0.4, pass5_unique: null,
};

// ───────────────────────── de filas crudas a registros normalizados ─────────────────────────
export function toRecords(bookings: RawBooking[], shop: RawShop[], classes: RawClass[]) {
  const nulls: Record<string, number> = {};
  const track = (label: string, raw: string | null | undefined, out: unknown) => {
    if (out === null) {
      const k = `${label}: ${(raw ?? '').trim() === '' ? 'vacío' : 'ilegible'}`;
      nulls[k] = (nulls[k] ?? 0) + 1;
    }
  };
  const optinOf = (v: string): 'yes' | 'no' | null => (v.trim() === 'yes' ? 'yes' : v.trim() === 'no' ? 'no' : null);
  const clean = (v: string | null | undefined) => (v == null || v.trim() === '' ? null : v.trim().replace(/\s+/g, ' '));
  const recs: Rec[] = [];

  for (const r of bookings) {
    const email = normEmail(r.email), phone = normPhone(r.phone), name = normName(r.player_name);
    const city = normName(r.city), when = parseDateTime(r.booked_at), amount = parseAmount(r.price_eur);
    track('reservas.email', r.email, email); track('reservas.teléfono', r.phone, phone);
    track('reservas.nombre', r.player_name, name); track('reservas.fecha', r.booked_at, when);
    track('reservas.importe', r.price_eur, amount);
    const { src_row_id: _drop, ...rest } = r;
    recs.push({
      key: `bookings:${r.src_row_id}`, source: 'bookings', id: r.src_row_id, email, phone, name,
      rawName: name === null ? null : clean(r.player_name), city, rawCity: city === null ? null : clean(r.city),
      when, optin: optinOf(r.marketing_optin), amount, level: null, content: JSON.stringify(rest),
    });
  }
  for (const r of shop) {
    const email = normEmail(r.customer_email), when = parseDateTime(r.sold_at), amount = parseAmount(r.amount_eur);
    track('tienda.email', r.customer_email, email); track('tienda.fecha', r.sold_at, when);
    track('tienda.importe', r.amount_eur, amount);
    const { src_row_id: _drop, ...rest } = r;
    recs.push({
      key: `shop:${r.src_row_id}`, source: 'shop', id: r.src_row_id, email, phone: null, name: null, rawName: null,
      city: null, rawCity: null, when, optin: null, amount, level: null, content: JSON.stringify(rest),
    });
  }
  for (const r of classes) {
    const phone = normPhone(r.mobile), name = normName(r.full_name), city = normName(r.city);
    const when = parseDateTime(r.signed_up_on), amount = parseAmount(r.amount_eur);
    track('clases.teléfono', r.mobile, phone); track('clases.nombre', r.full_name, name);
    track('clases.fecha', r.signed_up_on, when); track('clases.importe', r.amount_eur, amount);
    const { src_row_id: _drop, ...rest } = r;
    recs.push({
      key: `classes:${r.src_row_id}`, source: 'classes', id: r.src_row_id, email: null, phone, name,
      rawName: name === null ? null : clean(r.full_name), city, rawCity: city === null ? null : clean(r.city),
      when, optin: optinOf(r.marketing_optin), amount, level: clean(r.level), content: JSON.stringify(rest),
    });
  }
  return { recs, nulls };
}

// ───────────────────────── resolución ─────────────────────────
const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_m, sp: string, ch: string) => sp + ch.toUpperCase());
function nameQuality(raw: string): number {
  const mixed = /[a-zñáéíóú]/.test(raw) && /[A-ZÑÁÉÍÓÚ]/.test(raw) ? 2 : 0;
  const accents = /[áéíóúñÁÉÍÓÚÑ]/.test(raw) ? 1 : 0;
  return mixed + accents;
}

export function resolve(recs: Rec[]): ResolveResult {
  // ── pasada 0: duplicados exactos ──
  const firstOf = new Map<string, Rec>();
  const dupOf = new Map<string, Rec>();
  const uniq: Rec[] = [];
  for (const r of recs) {
    const k = `${r.source}|${r.content}`;
    const f = firstOf.get(k);
    if (f) dupOf.set(r.key, f);
    else { firstOf.set(k, r); uniq.push(r); }
  }

  // unión de conjuntos; la raíz es siempre el índice menor → numeración de contactos determinista
  const parent = uniq.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a: number, b: number) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); };
  const membersOf = (root: number) => { const out: number[] = []; for (let i = 0; i < uniq.length; i++) if (find(i) === root) out.push(i); return out; };

  const label = new Map<string, Label>();
  const setLabel = (i: number, l: Label) => { const k = uniq[i].key; if (!label.has(k)) label.set(k, l); };
  const queue: { a: number; b: number; reason: string }[] = [];
  const flaggedRows = new Set<number>();
  const sharedEmails = new Set<string>();

  const push = (m: Map<string, number[]>, k: string, i: number) => { const l = m.get(k); if (l) l.push(i); else m.set(k, [i]); };
  const byEmail = new Map<string, number[]>();
  const byPhone = new Map<string, number[]>();
  uniq.forEach((r, i) => { if (r.email) push(byEmail, r.email, i); if (r.phone) push(byPhone, r.phone, i); });

  const clusterCompat = (ra: number, rb: number) => {
    const na = membersOf(ra).map((i) => uniq[i].name).filter((n): n is string => n !== null);
    const nb = membersOf(rb).map((i) => uniq[i].name).filter((n): n is string => n !== null);
    if (na.length === 0 || nb.length === 0) return true;
    return na.some((x) => nb.some((y) => namesCompatible(x, y)));
  };
  const emailsOf = (root: number) => new Set(membersOf(root).map((i) => uniq[i].email).filter((e): e is string => e !== null));

  // ── pasada 1: mismo email ──
  for (const [email, ids] of byEmail) {
    if (ids.length < 2) continue;
    const subs: number[][] = [];
    const unnamed: number[] = [];
    for (const i of ids) {
      const nm = uniq[i].name;
      if (nm === null) { unnamed.push(i); continue; }
      const sub = subs.find((s) => s.some((j) => namesCompatible(uniq[j].name, nm)));
      if (sub) sub.push(i); else subs.push([i]);
    }
    if (subs.length === 0) subs.push([]);
    for (const i of unnamed) {
      const sub = subs.find((s) => s.some((j) => uniq[j].phone !== null && uniq[j].phone === uniq[i].phone))
        ?? subs.reduce((best, s) => (s.length > best.length ? s : best), subs[0]);
      sub.push(i);
    }
    if (subs.length > 1) sharedEmails.add(email);
    for (const s of subs) {
      for (let k = 1; k < s.length; k++) union(s[0], s[k]);
      if (s.length >= 2) for (const i of s) setLabel(i, 'pass1_email');
    }
    for (let x = 0; x < subs.length; x++) {
      for (let y = x + 1; y < subs.length; y++) queue.push({ a: subs[x][0], b: subs[y][0], reason: 'shared_email_different_names' });
    }
  }

  // ── pasada 2: sin email, mismo teléfono ──
  // Primero se agrupan entre sí las filas SIN email que comparten teléfono (si los nombres no se contradicen)
  // y después se busca a qué contacto CON email pertenece cada grupo. Si el teléfono encaja con varios
  // contactos compatibles, es ambiguo: no se fusiona y va a revisión.
  const rowsCompat = (xs: number[], ys: number[]) => {
    const nx = xs.map((i) => uniq[i].name).filter((n): n is string => n !== null);
    const ny = ys.map((i) => uniq[i].name).filter((n): n is string => n !== null);
    if (nx.length === 0 || ny.length === 0) return true;
    return nx.some((x) => ny.some((y) => namesCompatible(x, y)));
  };
  for (const [, ids] of byPhone) {
    const noEmail = ids.filter((i) => uniq[i].email === null);
    if (noEmail.length === 0) continue;
    const groups: number[][] = [];
    const unnamed: number[] = [];
    for (const i of noEmail) {
      const nm = uniq[i].name;
      if (nm === null) { unnamed.push(i); continue; }
      const g = groups.find((x) => x.some((j) => namesCompatible(uniq[j].name, nm)));
      if (g) g.push(i); else groups.push([i]);
    }
    if (groups.length === 0) groups.push([]);
    for (const i of unnamed) groups.reduce((best, g) => (g.length > best.length ? g : best), groups[0]).push(i);
    const live = groups.filter((g) => g.length > 0);
    for (let x = 0; x < live.length; x++) {
      for (let y = x + 1; y < live.length; y++) queue.push({ a: live[x][0], b: live[y][0], reason: 'same_phone_names_differ' });
    }
    for (const g of live) {
      for (let k = 1; k < g.length; k++) union(g[0], g[k]);
      const own = find(g[0]);
      const cand = new Set<number>();
      for (const j of ids) if (uniq[j].email !== null && find(j) !== own) cand.add(find(j));
      const compat = [...cand].filter((rt) => rowsCompat(g, membersOf(rt)));
      if (cand.size === 0) {
        if (g.length >= 2) for (const j of g) setLabel(j, 'pass2_phone');
      } else if (compat.length === 1) {
        const mem = membersOf(compat[0]);
        union(g[0], compat[0]);
        for (const j of [...g, ...mem]) setLabel(j, 'pass2_phone');
      } else if (compat.length === 0) {
        queue.push({ a: g[0], b: [...cand][0], reason: 'same_phone_names_differ' });
      } else {
        for (const rt of compat) queue.push({ a: g[0], b: rt, reason: 'phone_matches_several_contacts' });
      }
    }
  }

  // ── pasada 3: mismo teléfono, emails distintos ──
  for (const [, ids] of byPhone) {
    for (let x = 0; x < ids.length; x++) {
      for (let y = x + 1; y < ids.length; y++) {
        const ra = find(ids[x]), rb = find(ids[y]);
        if (ra === rb) continue;
        const ea = emailsOf(ra), eb = emailsOf(rb);
        if (ea.size === 0 || eb.size === 0) continue;
        if ([...ea].some((e) => eb.has(e))) continue; // comparten email: no son "emails distintos"
        if (!clusterCompat(ra, rb)) { queue.push({ a: ids[x], b: ids[y], reason: 'same_phone_different_emails_names_differ' }); continue; }
        const mem = [...membersOf(ra), ...membersOf(rb)];
        union(ra, rb);
        for (const j of mem) { setLabel(j, 'pass3_phone_flag'); flaggedRows.add(j); }
      }
    }
  }

  // ── pasada 4: mismo nombre + misma ciudad, sin nada en común → cola, NO fusiona ──
  {
    const info = new Map<number, { names: Set<string>; cities: Set<string>; emails: Set<string>; phones: Set<string>; first: number }>();
    uniq.forEach((r, i) => {
      const rt = find(i);
      let o = info.get(rt);
      if (!o) { o = { names: new Set(), cities: new Set(), emails: new Set(), phones: new Set(), first: i }; info.set(rt, o); }
      if (r.name) o.names.add(r.name);
      if (r.city) o.cities.add(r.city);
      if (r.email) o.emails.add(r.email);
      if (r.phone) o.phones.add(r.phone);
    });
    const byName = new Map<string, number[]>();
    for (const [rt, o] of info) for (const n of o.names) { const l = byName.get(n); if (l) l.push(rt); else byName.set(n, [rt]); }
    const seen = new Set<string>();
    for (const [, roots] of byName) {
      for (let x = 0; x < roots.length; x++) {
        for (let y = x + 1; y < roots.length; y++) {
          const A = info.get(roots[x])!, B = info.get(roots[y])!;
          const share = (s: Set<string>, t: Set<string>) => [...s].some((v) => t.has(v));
          if (!share(A.cities, B.cities) || share(A.emails, B.emails) || share(A.phones, B.phones)) continue;
          const k = `${roots[x]}-${roots[y]}`;
          if (seen.has(k)) continue;
          seen.add(k);
          queue.push({ a: A.first, b: B.first, reason: 'same_name_same_city' });
        }
      }
    }
  }

  // ── etiquetas finales: lo que está en la cola y nada resolvió → "en revisión"; el resto → único (pasada 5) ──
  const liveQueue = queue.filter((q) => find(q.a) !== find(q.b));
  for (const q of liveQueue) {
    for (const rt of [find(q.a), find(q.b)]) for (const j of membersOf(rt)) setLabel(j, 'pass4_review_queued');
  }
  for (let i = 0; i < uniq.length; i++) setLabel(i, 'pass5_unique');

  // ── contactos ──
  const roots = [...new Set(uniq.map((_, i) => find(i)))].sort((a, b) => a - b);
  const idOfRoot = new Map(roots.map((rt, n) => [rt, n + 1]));
  const contacts: ContactOut[] = [];
  const contactOfKey = new Map<string, number>();
  const membersByRoot = new Map<number, number[]>();
  uniq.forEach((_, i) => { const rt = find(i); const l = membersByRoot.get(rt); if (l) l.push(i); else membersByRoot.set(rt, [i]); });

  for (const rt of roots) {
    const idxs = membersByRoot.get(rt)!;
    const members = idxs.map((i) => uniq[i]);
    const recent = [...members].sort((a, b) => (b.when ?? '').localeCompare(a.when ?? ''));
    const email = recent.find((m) => m.email)?.email ?? null;
    const phone = recent.find((m) => m.phone)?.phone ?? null;

    const names = members.filter((m) => m.rawName !== null).sort((a, b) => nameQuality(b.rawName!) - nameQuality(a.rawName!));
    let first: string | null = null, last: string | null = null;
    if (names.length) {
      const best = names[0].rawName!;
      const shown = nameQuality(best) >= 2 ? best : titleCase(best);
      const parts = shown.split(' ');
      first = parts[0]; last = parts.slice(1).join(' ') || null;
    }
    const cityCount = new Map<string, { n: number; raw: string }>();
    for (const m of members) if (m.city && m.rawCity) { const c = cityCount.get(m.city) ?? { n: 0, raw: m.rawCity }; c.n++; cityCount.set(m.city, c); }
    const city = [...cityCount.values()].sort((a, b) => b.n - a.n)[0]?.raw ?? null;

    const decl = recent.find((m) => m.optin !== null && m.when !== null);
    const level = recent.find((m) => m.level !== null)?.level ?? null;

    const cid = idOfRoot.get(rt)!;
    contacts.push({
      contact_id: cid, email_norm: email, phone_norm: phone, first_name: first, last_name: last, city,
      consent_marketing: decl?.optin === 'yes', consent_source: decl ? decl.source : null,
      consent_date: decl?.when ? decl.when.slice(0, 10) : null, playing_level: level,
      shared_email: email !== null && sharedEmails.has(email), needs_review: idxs.some((i) => flaggedRows.has(i)),
    });
    for (const m of members) contactOfKey.set(m.key, cid);
  }

  // ── enlaces e interacciones ──
  const links: LinkOut[] = [];
  const interactions: InteractionOut[] = [];
  const by_label: Record<Label, number> = {
    pass0_exact_duplicate: 0, pass1_email: 0, pass2_phone: 0, pass3_phone_flag: 0, pass4_review_queued: 0, pass5_unique: 0,
  };
  let noDate = 0;
  for (const r of recs) {
    const dup = dupOf.get(r.key);
    const cid = contactOfKey.get((dup ?? r).key)!;
    const l: Label = dup ? 'pass0_exact_duplicate' : label.get(r.key)!;
    by_label[l]++;
    links.push({ contact_id: cid, source_name: r.source, source_row_id: r.id, match_method: l, match_score: SCORE[l] });
    if (dup) continue; // el duplicado exacto no genera una segunda interacción
    if (r.when === null) { noDate++; continue; }
    interactions.push({
      contact_id: cid, occurred_at: r.when,
      type: r.source === 'bookings' ? 'booking' : r.source === 'shop' ? 'purchase' : 'class_signup',
      amount_eur: r.amount, channel: r.source === 'bookings' ? 'web_booking' : r.source === 'shop' ? 'store' : 'academy',
      source_name: r.source, source_row_id: r.id,
    });
  }

  // ── cola de revisión a nivel de contacto ──
  const reviews: ReviewOut[] = [];
  const seenPair = new Set<string>();
  for (const q of liveQueue) {
    const a = idOfRoot.get(find(q.a))!, b = idOfRoot.get(find(q.b))!;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    const k = `${lo}-${hi}`;
    if (seenPair.has(k)) continue;
    seenPair.add(k);
    reviews.push({ contact_id_a: lo, contact_id_b: hi, reason: q.reason });
  }
  const reviews_by_reason: Record<string, number> = {};
  for (const r of reviews) reviews_by_reason[r.reason] = (reviews_by_reason[r.reason] ?? 0) + 1;

  return {
    contacts, links, interactions, reviews,
    counts: {
      source_rows: recs.length, unique_rows: uniq.length, contacts: contacts.length, by_label, reviews_by_reason,
      shared_email_contacts: contacts.filter((c) => c.shared_email).length,
      flagged_contacts: contacts.filter((c) => c.needs_review).length,
      rows_without_usable_date: noDate,
    },
  };
}
