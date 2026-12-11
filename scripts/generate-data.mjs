// Generador de datos 100 % INVENTADOS para el CRM del club de tenis.
// Determinista (semilla fija): el mismo script produce siempre los mismos CSV.
// Escribe en /data: bookings.csv, shop_sales.csv, class_signups.csv,
//                   ground_truth.json (verdad: qué persona real hay tras cada fila)
//                   INJECTED_DEFECTS.md (lista de defectos inyectados, con conteos MEDIDOS)
// Uso: node scripts/generate-data.mjs
//
// Seguridad de los datos: emails solo en dominios reservados (example.com/.org/.net);
// nombres combinados al azar de listas genéricas; teléfonos aleatorios.

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data');
fs.mkdirSync(OUT, { recursive: true });

// ───────────────────────── parámetros ─────────────────────────
const SEED = 20261212;
const FINAL = { bookings: 400, shop: 150, classes: 120 };      // filas en el CSV (con duplicados)
const DUPS = { bookings: 8, shop: 4, classes: 3 };             // 15 duplicados exactos
const UNIQ = {
  bookings: FINAL.bookings - DUPS.bookings,
  shop: FINAL.shop - DUPS.shop,
  classes: FINAL.classes - DUPS.classes,
};
const EMPTY_EMAIL = { bookings: 15, shop: 10 };                // 25 filas sin email
const PHONE_IN_NAME = 8;                                       // 8 filas con teléfono en el nombre
const WITHDRAWN = 8;                                           // personas que retiran el consentimiento

const START = Date.UTC(2025, 6, 1);                            // 2025-07-01
const END = Date.UTC(2026, 11, 10);                            // 2026-12-10
const DAY = 86400000;
const TOTAL_DAYS = Math.round((END - START) / DAY);

// ───────────────────────── azar con semilla ─────────────────────────
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(SEED);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (p) => rnd() < p;
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ───────────────────────── listas genéricas ─────────────────────────
const FEM = ['María','Lucía','Carmen','Marta','Elena','Paula','Laura','Cristina','Ana','Sofía','Irene','Beatriz','Alba','Sara','Raquel','Pilar','Nuria','Inés','Rocío','Teresa','Silvia','Patricia','Lorena','Clara','Natalia','Eva','Julia','Noelia','Mónica','Verónica'];
const MAS = ['Carlos','Javier','Miguel','Álvaro','David','Daniel','Pablo','Sergio','Jorge','Adrián','Rubén','Andrés','Iván','Raúl','Óscar','Héctor','Fernando','Diego','Marcos','Hugo','Víctor','Alberto','Manuel','Guillermo','Ignacio','Tomás','Rafael','Enrique','Gonzalo','Luis'];
const SUR = ['García','Rodríguez','González','Fernández','López','Martínez','Sánchez','Pérez','Gómez','Martín','Jiménez','Ruiz','Hernández','Díaz','Moreno','Álvarez','Muñoz','Romero','Alonso','Gutiérrez','Navarro','Torres','Domínguez','Vázquez','Ramos','Gil','Ramírez','Serrano','Blanco','Molina','Morales','Suárez','Ortega','Delgado','Castro','Ortiz','Rubio','Marín','Sanz','Iglesias','Medina','Cortés','Garrido','Santos','Castillo','Lozano','Guerrero','Cano','Prieto','Méndez'];
const DOMAINS = ['example.com', 'example.org', 'example.net'];
const CITY_BAG = [['Madrid', 4], ['Pozuelo de Alarcón', 3], ['Majadahonda', 2], ['Las Rozas', 2], ['Alcobendas', 2], ['Boadilla del Monte', 1]]
  .flatMap(([c, w]) => Array(w).fill(c));
const PRODUCTS = [
  ['Bote de pelotas', 4.5], ['Overgrip x3', 6.9], ['Grip', 9.9], ['Cuerdas', 22], ['Cerveza', 3.2],
  ['Bocadillo', 5.5], ['Agua', 1.5], ['Camiseta club', 24.9], ['Raqueta', 119], ['Cordaje y montaje', 28],
];

const stripAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = (s) => stripAccents(s).toLowerCase().replace(/[^a-z]/g, '');
const nameKey = (f, l) => stripAccents(`${f} ${l}`).toLowerCase();

// ───────────────────────── personas ─────────────────────────
const persons = [];
const usedNames = new Set();
const usedEmails = new Set();
const usedPhones = new Set();
let pidCounter = 0;

function newPhone() {
  for (;;) {
    const p = (chance(0.85) ? '6' : '7') + String(ri(0, 99999999)).padStart(8, '0');
    if (!usedPhones.has(p)) { usedPhones.add(p); return p; }
  }
}
function newEmail(first, last) {
  const f = slug(first), l = slug(last);
  for (;;) {
    const local = pick([`${f}.${l}`, `${f[0]}${l}`, `${f}${l}${ri(1, 99)}`, `${f}_${l}`, `${f}.${l}${ri(1, 99)}`]);
    const e = `${local}@${pick(DOMAINS)}`;
    if (!usedEmails.has(e)) { usedEmails.add(e); return e; }
  }
}

function mkPerson(kind, o = {}) {
  const gender = chance(0.5) ? 'F' : 'M';
  let first = o.first, last = o.last;
  if (!o.first) {
    for (;;) {
      first = pick(gender === 'F' ? FEM : MAS);
      last = o.last ?? pick(SUR);
      const key = nameKey(first, last);
      if (!usedNames.has(key)) { usedNames.add(key); break; }
    }
  }
  const lapsed = chance(0.3);
  let firstD, lastD;
  if (lapsed) { firstD = ri(0, TOTAL_DAYS - 300); lastD = Math.min(TOTAL_DAYS, firstD + ri(0, 120)); }
  else { firstD = ri(0, TOTAL_DAYS - 60); lastD = TOTAL_DAYS - ri(0, 40); }
  const p = {
    person_id: `P${String(++pidCounter).padStart(4, '0')}`,
    kind, first, last,
    city: o.city ?? pick(CITY_BAG),
    emails: [], phone: null, phone2: null,
    inB: false, inS: false, inC: false,
    nB: 0, nS: 0, nC: 0,
    firstD, lastD,
    dow: pick([1, 2, 3, 4, 5, 6, 0, 2, 4]),
    hour: pick([8, 9, 10, 18, 19, 20, 21]),
    level: pick(['iniciación', 'intermedio', 'avanzado']),
    optin: chance(0.55) ? 'yes' : chance(0.45) ? 'no' : null,
    trialOnly: false,
  };
  persons.push(p);
  return p;
}
function withEmail(p) { p.emails = [newEmail(p.first, p.last)]; return p; }
function withPhone(p) { p.phone = newPhone(); return p; }

// multi-fuente (90 personas que aparecen en más de un fichero)
for (let i = 0; i < 40; i++) { const p = withPhone(withEmail(mkPerson('multi_bs'))); p.inB = p.inS = true; }
for (let i = 0; i < 25; i++) { const p = withPhone(withEmail(mkPerson('multi_bc'))); p.inB = p.inC = true; }
for (let i = 0; i < 17; i++) { const p = withPhone(withEmail(mkPerson('multi_bsc'))); p.inB = p.inS = p.inC = true; }
for (let i = 0; i < 8; i++) { const p = withPhone(withEmail(mkPerson('multi_sc'))); p.inS = p.inC = true; } // sin clave común: irresolubles
// 12 personas con dos emails y el mismo teléfono (solo reservas)
for (let i = 0; i < 12; i++) {
  const p = withPhone(withEmail(mkPerson('two_emails')));
  p.emails.push(newEmail(p.first, p.last));
  p.inB = true;
}
// 5 familias que comparten el email del adulto (solo reservas)
const FAMILY_KIDS = [2, 2, 2, 1, 1];
for (const nKids of FAMILY_KIDS) {
  const parent = withPhone(withEmail(mkPerson('family_parent')));
  parent.inB = true;
  for (let k = 0; k < nKids; k++) {
    const kid = mkPerson('family_child', { last: parent.last, city: parent.city });
    kid.emails = [...parent.emails]; kid.phone = parent.phone; kid.inB = true;
  }
}
// 6 personas "solo nombre+ciudad": mismo nombre y ciudad, pero otro teléfono en clases y sin email allí
for (let i = 0; i < 6; i++) {
  const p = withPhone(withEmail(mkPerson('hard_pair')));
  p.phone2 = newPhone(); p.inB = p.inC = true;
}
// 4 pares de homónimos: dos personas DISTINTAS con mismo nombre y ciudad
for (let i = 0; i < 4; i++) {
  const x = withPhone(withEmail(mkPerson('homonym_b'))); x.inB = true;
  const y = mkPerson('homonym_c', { first: x.first, last: x.last, city: x.city });
  y.phone = newPhone(); y.inC = true;
}
// solitarios
for (let i = 0; i < 40; i++) { const p = withPhone(withEmail(mkPerson('single_b'))); p.inB = true; }
for (let i = 0; i < 35; i++) { const p = withEmail(mkPerson('single_s')); p.inS = true; }
for (let i = 0; i < 35; i++) {
  const p = withPhone(mkPerson('single_c')); p.inC = true;
  if (chance(0.45)) { p.trialOnly = true; if (chance(0.7)) p.optin = 'yes'; }
}

// ───────────────────────── reparto de filas por persona ─────────────────────────
function allocate(key, flag, target, minOf, maxOf, initFn) {
  const ps = persons.filter((p) => p[flag]);
  for (const p of ps) p[key] = Math.max(minOf(p), initFn(p));
  let total = ps.reduce((a, p) => a + p[key], 0);
  let guard = 0;
  while (total !== target) {
    if (++guard > 1e6) throw new Error(`No se puede alcanzar ${target} en ${key}`);
    const p = pick(ps);
    if (total < target && p[key] < maxOf(p)) { p[key]++; total++; }
    else if (total > target && p[key] > minOf(p)) { p[key]--; total--; }
  }
}
allocate('nB', 'inB', UNIQ.bookings, (p) => (p.kind === 'two_emails' ? 3 : 1), () => 10,
  () => 1 + (chance(0.55) ? ri(0, 2) : ri(0, 5)));
allocate('nS', 'inS', UNIQ.shop, () => 1, () => 5, () => 1 + (chance(0.3) ? ri(1, 2) : 0));
allocate('nC', 'inC', UNIQ.classes, () => 1, (p) => (p.trialOnly ? 1 : 3), (p) => (p.trialOnly ? 1 : 1 + (chance(0.2) ? 1 : 0)));

// ───────────────────────── filas canónicas ─────────────────────────
const isoDay = (d) => new Date(START + d * DAY).toISOString().slice(0, 10);
const dowOf = (d) => new Date(START + d * DAY).getUTCDay();

function pickDay(p, preferDow) {
  let d = ri(p.firstD, p.lastD);
  if (preferDow && chance(0.65)) {
    for (const off of [0, 1, -1, 2, -2, 3, -3]) {
      const c = d + off;
      if (c >= p.firstD && c <= p.lastD && dowOf(c) === p.dow) { d = c; break; }
    }
  }
  return d;
}
function rowOptin(p) {
  if (p.optin === 'yes') return chance(0.8) ? 'yes' : '';
  if (p.optin === 'no') return chance(0.6) ? 'no' : '';
  return '';
}

const B = [], S = [], C = [];
for (const p of persons) {
  if (p.inB) {
    for (let i = 0; i < p.nB; i++) {
      const d = pickDay(p, true);
      const hour = chance(0.7) ? p.hour : ri(8, 21);
      const court = ri(1, 6);
      let price = court <= 2 ? 16 : court <= 4 ? 14 : 22;
      if (hour >= 18) price += 4;
      if (hour < 10) price -= 2;
      if ([0, 6].includes(dowOf(d))) price += 2;
      B.push({
        p, d, hour, court, price,
        emailIdx: p.kind === 'two_emails' ? (i === 0 ? 0 : i === 1 ? 1 : ri(0, 1)) : 0,
        optin: rowOptin(p), key: d * 100 + hour,
      });
    }
  }
  if (p.inS) {
    for (let i = 0; i < p.nS; i++) {
      const d = pickDay(p, false);
      const [product, base] = pick(PRODUCTS);
      const amount = product === 'Raqueta' ? ri(89, 189) : product === 'Cuerdas' ? ri(18, 35) : base;
      S.push({ p, d, product, amount, key: d });
    }
  }
  if (p.inC) {
    const ds = Array.from({ length: p.nC }, () => pickDay(p, false)).sort((a, b) => a - b);
    const firstTrial = !p.trialOnly && p.nC >= 2 && chance(0.5);
    ds.forEach((d, i) => {
      const plan = p.trialOnly || (firstTrial && i === 0) ? 'prueba' : pick(['mensual', 'trimestral']);
      C.push({ p, d, plan, amount: plan === 'prueba' ? 0 : plan === 'mensual' ? 55 : 150, optin: rowOptin(p), key: d * 100 });
    });
  }
}
const byKey = (a, b) => a.key - b.key;
B.sort(byKey); S.sort(byKey); C.sort(byKey);
assert.equal(B.length, UNIQ.bookings); assert.equal(S.length, UNIQ.shop); assert.equal(C.length, UNIQ.classes);

// ───────────────────────── consentimiento retirado (conflicto entre filas) ─────────────────────────
{
  const formRowsOf = (p) => [...B.filter((r) => r.p === p), ...C.filter((r) => r.p === p)].sort((a, b) => a.d - b.d || (a.hour ?? 0) - (b.hour ?? 0));
  const cands = shuffle(persons.filter((p) => ['multi_bs', 'multi_bc', 'multi_bsc', 'single_b'].includes(p.kind) && formRowsOf(p).length >= 3));
  for (const p of cands.slice(0, WITHDRAWN)) {
    const rows = formRowsOf(p);
    const half = Math.ceil(rows.length / 2);
    rows.forEach((r, i) => { r.optin = i < half ? 'yes' : 'no'; });
    p.withdrawn = true;
  }
}

// ───────────────────────── ids de origen ─────────────────────────
B.forEach((r, i) => { r.id = `B-${String(i + 1).padStart(5, '0')}`; });
S.forEach((r, i) => { r.id = `T-${String(i + 1).padStart(5, '0')}`; });
C.forEach((r, i) => { r.id = `S-${String(i + 1).padStart(5, '0')}`; });

// ───────────────────────── defectos inyectados ─────────────────────────
const T = {
  email_mixed_case: 0, email_padded: 0, email_plus_tag: 0,
  name_upper: 0, name_lower: 0, name_no_accent: 0, name_double_space: 0, name_trailing_space: 0,
  phone_spaces: 0, phone_plus34: 0, phone_dashes: 0, phone_paren34: 0, phone_plain: 0,
  empty_email_bookings: 0, empty_email_shop: 0, phone_in_name: 0,
};
function mutateEmail(e) {
  let v = e;
  if (chance(0.06)) { const [l, d] = v.split('@'); v = `${l}+${pick(['tenis', 'club', 'pistas', 'news'])}@${d}`; T.email_plus_tag++; }
  if (chance(0.12)) {
    const w = [...v].map((c) => (chance(0.35) ? c.toUpperCase() : c)).join('');
    if (w !== v) { v = w; T.email_mixed_case++; }
  }
  if (chance(0.06)) { v = chance(0.5) ? ` ${v}` : `${v} `; T.email_padded++; }
  return v;
}
function mutateName(name) {
  let v = name;
  if (chance(0.08) && stripAccents(v) !== v) { v = stripAccents(v); T.name_no_accent++; }
  const r = rnd();
  if (r < 0.15) { v = v.toUpperCase(); T.name_upper++; }
  else if (r < 0.23) { v = v.toLowerCase(); T.name_lower++; }
  if (chance(0.06)) { v = v.replace(' ', '  '); T.name_double_space++; }
  if (chance(0.06)) { v = `${v} `; T.name_trailing_space++; }
  return v;
}
function fmtPhone(ph) {
  const r = rnd();
  if (r < 0.35) { T.phone_spaces++; return `${ph.slice(0, 3)} ${ph.slice(3, 6)} ${ph.slice(6)}`; }
  if (r < 0.5) { T.phone_plus34++; return chance(0.5) ? `+34 ${ph}` : `+34${ph}`; }
  if (r < 0.6) { T.phone_dashes++; return `${ph.slice(0, 3)}-${ph.slice(3, 5)}-${ph.slice(5, 7)}-${ph.slice(7)}`; }
  if (r < 0.7) { T.phone_paren34++; return `(+34) ${ph.slice(0, 3)} ${ph.slice(3, 6)} ${ph.slice(6)}`; }
  T.phone_plain++; return ph;
}

// selección de filas para "email vacío" y "teléfono en el nombre"
function chooseRows(rows, n, eligible, taken) {
  const seenP = new Set();
  const out = new Set();
  for (const r of shuffle(rows.map((x, i) => ({ x, i })))) {
    if (out.size === n) break;
    if (taken.has(r.i) || seenP.has(r.x.p) || !eligible(r.x)) continue;
    out.add(r.i); seenP.add(r.x.p);
  }
  assert.equal(out.size, n, 'No hay filas suficientes para el defecto');
  return out;
}
const bEmpty = chooseRows(B, EMPTY_EMAIL.bookings, (r) => ['multi_bs', 'multi_bc', 'multi_bsc', 'single_b'].includes(r.p.kind) && r.p.nB >= 2, new Set());
const bPhoneName = chooseRows(B, PHONE_IN_NAME, (r) => ['multi_bs', 'multi_bc', 'multi_bsc', 'single_b'].includes(r.p.kind) && r.p.nB >= 2, bEmpty);
const sEmpty = chooseRows(S, EMPTY_EMAIL.shop, (r) => r.p.nS >= 2 || r.p.kind === 'single_s', new Set());

const FB = B.map((r, i) => {
  const emailCanon = r.p.emails[r.emailIdx];
  let email;
  if (bEmpty.has(i)) { email = ''; T.empty_email_bookings++; } else email = mutateEmail(emailCanon);
  let name;
  if (bPhoneName.has(i)) { const ph = r.p.phone; name = `${ph.slice(0, 3)} ${ph.slice(3, 6)} ${ph.slice(6)}`; T.phone_in_name++; }
  else name = mutateName(`${r.p.first} ${r.p.last}`);
  return {
    _pid: r.p.person_id, _flag: bEmpty.has(i) || bPhoneName.has(i),
    booking_id: r.id, player_name: name, email, phone: fmtPhone(r.p.phone), city: r.p.city,
    court: `Pista ${r.court}`, booked_at: `${isoDay(r.d)} ${String(r.hour).padStart(2, '0')}:00`,
    price_eur: r.price.toFixed(2), marketing_optin: r.optin,
  };
});
const FS = S.map((r, i) => {
  let email;
  if (sEmpty.has(i)) { email = ''; T.empty_email_shop++; } else email = mutateEmail(r.p.emails[0]);
  const [y, m, d] = isoDay(r.d).split('-');
  return {
    _pid: r.p.person_id, _flag: sEmpty.has(i),
    ticket_id: r.id, customer_email: email, sold_at: `${d}/${m}/${y}`,
    product: r.product, amount_eur: Number(r.amount).toFixed(2),
  };
});
const FC = C.map((r) => ({
  _pid: r.p.person_id, _flag: false,
  signup_id: r.id, full_name: mutateName(`${r.p.first} ${r.p.last}`),
  mobile: fmtPhone(r.p.phone2 ?? r.p.phone), city: r.p.city, level: r.p.level,
  plan: r.plan, signed_up_on: isoDay(r.d), amount_eur: r.amount.toFixed(2), marketing_optin: r.optin,
}));

// duplicados exactos (se copian después de aplicar los defectos; nunca sobre filas ya marcadas)
function withDuplicates(rows, n) {
  const idx = new Set();
  for (const i of shuffle(rows.map((_, i) => i))) {
    if (idx.size === n) break;
    if (!rows[i]._flag) idx.add(i);
  }
  assert.equal(idx.size, n);
  const out = [];
  rows.forEach((r, i) => { out.push(r); if (idx.has(i)) out.push({ ...r }); });
  return out;
}
const OB = withDuplicates(FB, DUPS.bookings);
const OS = withDuplicates(FS, DUPS.shop);
const OC = withDuplicates(FC, DUPS.classes);

// ───────────────────────── escritura de CSV ─────────────────────────
const esc = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function writeCsv(file, cols, rows) {
  const text = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
  fs.writeFileSync(path.join(OUT, file), text, 'utf8');
}
const COLS = {
  bookings: ['booking_id', 'player_name', 'email', 'phone', 'city', 'court', 'booked_at', 'price_eur', 'marketing_optin'],
  shop: ['ticket_id', 'customer_email', 'sold_at', 'product', 'amount_eur'],
  classes: ['signup_id', 'full_name', 'mobile', 'city', 'level', 'plan', 'signed_up_on', 'amount_eur', 'marketing_optin'],
};
writeCsv('bookings.csv', COLS.bookings, OB);
writeCsv('shop_sales.csv', COLS.shop, OS);
writeCsv('class_signups.csv', COLS.classes, OC);

// ───────────────────────── verificación y verdad de referencia ─────────────────────────
assert.equal(OB.length, FINAL.bookings); assert.equal(OS.length, FINAL.shop); assert.equal(OC.length, FINAL.classes);
const distinct = (rows, cols) => new Set(rows.map((r) => cols.map((c) => r[c]).join('\u0001'))).size;
const dupCount = {
  bookings: OB.length - distinct(OB, COLS.bookings),
  shop: OS.length - distinct(OS, COLS.shop),
  classes: OC.length - distinct(OC, COLS.classes),
};
assert.deepEqual(dupCount, DUPS);
assert.equal(OB.filter((r) => r.email === '').length, EMPTY_EMAIL.bookings);
assert.equal(OS.filter((r) => r.customer_email === '').length, EMPTY_EMAIL.shop);
assert.equal(OB.filter((r) => /^\d{3} \d{3} \d{3}$/.test(r.player_name)).length, PHONE_IN_NAME);

// personas por combinación de ficheros
const filesOf = new Map(persons.map((p) => [p.person_id, new Set()]));
OB.forEach((r) => filesOf.get(r._pid).add('bookings'));
OS.forEach((r) => filesOf.get(r._pid).add('shop'));
OC.forEach((r) => filesOf.get(r._pid).add('classes'));
const combo = {};
for (const p of persons) { const k = [...filesOf.get(p.person_id)].sort().join('+'); (combo[k] ??= []).push(p); }
const multiKinds = ['multi_bs', 'multi_bc', 'multi_bsc', 'multi_sc'];
const multi90 = persons.filter((p) => multiKinds.includes(p.kind) && filesOf.get(p.person_id).size >= 2).length;
assert.equal(multi90, 90);
const twoEmail = persons.filter((p) => {
  if (p.kind !== 'two_emails') return false;
  const emails = new Set(OB.filter((r) => r._pid === p.person_id).map((r) => r.email.trim().toLowerCase().replace(/\+[^@]*@/, '@')));
  return emails.size === 2;
}).length;
assert.equal(twoEmail, 12);
const withdrawn = persons.filter((p) => {
  if (!p.withdrawn) return false;
  const rows = [...OB.filter((r) => r._pid === p.person_id).map((r) => ({ d: r.booked_at.slice(0, 10), o: r.marketing_optin })),
                ...OC.filter((r) => r._pid === p.person_id).map((r) => ({ d: r.signed_up_on, o: r.marketing_optin }))].sort((a, b) => a.d.localeCompare(b.d));
  return rows.some((r) => r.o === 'yes') && rows[rows.length - 1].o === 'no';
}).length;
assert.equal(withdrawn, WITHDRAWN);

const kindCount = {};
persons.forEach((p) => { kindCount[p.kind] = (kindCount[p.kind] ?? 0) + 1; });

const truth = {
  seed: SEED,
  note: 'Datos 100% inventados. rows.<fichero>[i] = person_id real de la fila de datos i+1 del CSV (sin cabecera).',
  totals: { source_rows: OB.length + OS.length + OC.length, true_persons: persons.length },
  persons: persons.map((p) => ({
    person_id: p.person_id, kind: p.kind, first: p.first, last: p.last, city: p.city,
    emails: p.emails, phones: [p.phone, p.phone2].filter(Boolean), files: [...filesOf.get(p.person_id)].sort(),
  })),
  rows: { bookings: OB.map((r) => r._pid), shop: OS.map((r) => r._pid), classes: OC.map((r) => r._pid) },
};
fs.writeFileSync(path.join(OUT, 'ground_truth.json'), JSON.stringify(truth, null, 1) + '\n', 'utf8');

// ───────────────────────── informe de defectos (conteos medidos) ─────────────────────────
const comboLines = Object.entries(combo).sort().map(([k, v]) => `| ${k} | ${v.length} |`).join('\n');
const md = `# Defectos inyectados a propósito (verdad de referencia)

> Todos los datos son **inventados**. Emails solo en dominios reservados (\`example.com/.org/.net\`).
> Generado por \`scripts/generate-data.mjs\` (semilla ${SEED}). Los conteos de abajo se **miden** sobre los CSV finales; el script falla si no coinciden con lo previsto.
> \`ground_truth.json\` guarda qué persona real hay detrás de cada fila, para comprobar la resolución de identidad.

## Volumen
| Fichero | Filas (con duplicados) | Filas únicas |
|---|---|---|
| bookings.csv (reservas de pista) | ${OB.length} | ${UNIQ.bookings} |
| shop_sales.csv (tienda/cafetería) | ${OS.length} | ${UNIQ.shop} |
| class_signups.csv (clases) | ${OC.length} | ${UNIQ.classes} |
| **Total** | **${OB.length + OS.length + OC.length}** | ${UNIQ.bookings + UNIQ.shop + UNIQ.classes} |

Personas reales distintas detrás de las filas: **${persons.length}**.

## Defectos pedidos (conteos exactos)
| Defecto | Cantidad |
|---|---|
| Personas que aparecen en más de un fichero (con escritura inconsistente) | **${multi90}** (40 reservas+tienda, 25 reservas+clases, 17 en los tres, 8 tienda+clases) |
| Personas con dos emails distintos y el mismo teléfono (solo reservas) | **${twoEmail}** |
| Filas con email vacío | **${T.empty_email_bookings + T.empty_email_shop}** (${T.empty_email_bookings} reservas + ${T.empty_email_shop} tienda) |
| Filas con un teléfono escrito en el campo nombre | **${T.phone_in_name}** (reservas) |
| Filas duplicadas exactas | **${dupCount.bookings + dupCount.shop + dupCount.classes}** (${dupCount.bookings} reservas + ${dupCount.shop} tienda + ${dupCount.classes} clases) |
| Formatos de fecha | reservas \`yyyy-mm-dd hh:mm\`, tienda \`dd/mm/yyyy\`, clases \`yyyy-mm-dd\` |

## Defectos de escritura (filas afectadas)
| Tipo | Filas |
|---|---|
| Email con mayúsculas mezcladas | ${T.email_mixed_case} |
| Email con espacio al principio o al final | ${T.email_padded} |
| Email con \`+etiqueta\` | ${T.email_plus_tag} |
| Nombre en MAYÚSCULAS | ${T.name_upper} |
| Nombre en minúsculas | ${T.name_lower} |
| Nombre sin tildes (cuando las tenía) | ${T.name_no_accent} |
| Nombre con doble espacio | ${T.name_double_space} |
| Nombre con espacio final | ${T.name_trailing_space} |
| Teléfono \`612 345 678\` | ${T.phone_spaces} |
| Teléfono \`+34…\` | ${T.phone_plus34} |
| Teléfono \`612-34-56-78\` | ${T.phone_dashes} |
| Teléfono \`(+34) 612 345 678\` | ${T.phone_paren34} |
| Teléfono limpio \`612345678\` | ${T.phone_plain} |

## Casos difíciles añadidos (para poner a prueba la regla de identidad)
| Caso | Personas | Qué debería pasar |
|---|---|---|
| **Familias**: un adulto y menores que reservan con el mismo email y teléfono | ${kindCount.family_parent} familias, ${kindCount.family_parent + kindCount.family_child} personas | El email idéntico NO debe fusionar si los nombres son claramente distintos → cola de revisión |
| **Mismo nombre y ciudad, otro teléfono, sin email en clases** (misma persona real) | ${kindCount.hard_pair} | Pase 4: no fusiona, va a cola de revisión |
| **Homónimos**: dos personas distintas, mismo nombre y ciudad | ${kindCount.homonym_b} pares | Pase 4: va a cola de revisión; NO es la misma persona |
| **Tienda + clases sin clave común** (email en tienda, solo móvil en clases) | ${kindCount.multi_sc} | Irresolubles por diseño: quedan como contactos separados |
| **Filas de tienda sin email** (sin nombre ni teléfono) | ${T.empty_email_shop} | Irresolubles: contacto propio cada una |
| **Consentimiento retirado**: opt-in 'yes' en filas antiguas y 'no' en las nuevas | ${withdrawn} | Gana la declaración más reciente |

## Personas por combinación de ficheros
| Ficheros | Personas |
|---|---|
${comboLines}

## Personas por tipo (según cómo se generaron)
| Tipo | Personas |
|---|---|
${Object.entries(kindCount).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}

## Consentimiento (campo \`marketing_optin\`)
Solo lo traen reservas y clases (formularios). Valores: \`yes\`, \`no\` o vacío (no preguntado). La tienda no lo recoge: quien solo aparece en tienda **no tiene consentimiento** y nunca entra en una audiencia.
`;
fs.writeFileSync(path.join(OUT, 'INJECTED_DEFECTS.md'), md, 'utf8');

console.log('OK');
console.log('Filas:', { bookings: OB.length, shop: OS.length, classes: OC.length });
console.log('Personas reales:', persons.length, '| multi-fichero:', multi90);
console.log('Defectos:', JSON.stringify(T));
console.log('Duplicados:', dupCount, '| dos emails:', twoEmail, '| consent retirado:', withdrawn);
