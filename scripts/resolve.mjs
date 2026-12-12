// Ejecuta la resolución de identidad sobre las tablas de origen de Supabase, la compara con la
// verdad de referencia (data/ground_truth.json) y, salvo con --dry-run, escribe el resultado.
//   npm run data:resolve -- --dry-run     solo calcula y escribe data/resolution_report.md
//   npm run data:resolve                  además reconstruye contact, link, interaction y review_queue
// Idempotente: borra y reconstruye con los mismos ids (contact_id depende solo del orden de las filas).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { resolve, toRecords } from '../lib/identity/resolve.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRY = process.argv.includes('--dry-run');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function all(table) {
  let out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select('*').order('src_row_id').range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out = out.concat(data);
    if (data.length < 1000) break;
  }
  return out;
}

const [bookings, shop, classes] = await Promise.all([all('source_bookings'), all('source_shop'), all('source_classes')]);
const { recs, nulls } = toRecords(bookings, shop, classes);
const result = resolve(recs);
const { counts } = result;

// ───────── comparación con la verdad de referencia ─────────
const truth = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'ground_truth.json'), 'utf8'));
const kindOf = new Map(truth.persons.map((p) => [p.person_id, p.kind]));
const personOf = (source, id) => truth.rows[source][id - 1];
const rowKey = (l) => `${l.source_name}:${l.source_row_id}`;

const perContact = new Map(), perPerson = new Map(), cell = new Map();
const personsInContact = new Map(), contactsOfPerson = new Map();
const inc = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
for (const l of result.links) {
  const p = personOf(l.source_name, l.source_row_id);
  inc(perContact, l.contact_id); inc(perPerson, p); inc(cell, `${l.contact_id}|${p}`);
  (personsInContact.get(l.contact_id) ?? personsInContact.set(l.contact_id, new Set()).get(l.contact_id)).add(p);
  (contactsOfPerson.get(p) ?? contactsOfPerson.set(p, new Set()).get(p)).add(l.contact_id);
}
const C2 = (n) => (n * (n - 1)) / 2;
const sum = (m) => [...m.values()].reduce((a, n) => a + C2(n), 0);
const sameContact = sum(perContact), samePerson = sum(perPerson), TP = sum(cell);
const FP = sameContact - TP, FN = samePerson - TP;

const falseMerged = [...personsInContact].filter(([, s]) => s.size > 1);
const byKind = {};
for (const p of truth.persons) {
  const k = p.kind;
  byKind[k] ??= { personas: 0, enteras: 0, partidas: 0, extra: 0 };
  byKind[k].personas++;
  const nContacts = contactsOfPerson.get(p.person_id)?.size ?? 0;
  if (nContacts <= 1) byKind[k].enteras++; else { byKind[k].partidas++; byKind[k].extra += nContacts - 1; }
}
const extraContacts = Object.values(byKind).reduce((a, v) => a + v.extra, 0);
const reviewTruth = { mismaPersona: 0, personasDistintas: 0 };
for (const r of result.reviews) {
  const pa = personsInContact.get(r.contact_id_a), pb = personsInContact.get(r.contact_id_b);
  if ([...pa].some((p) => pb.has(p))) reviewTruth.mismaPersona++; else reviewTruth.personasDistintas++;
}
// comprobaciones de integridad del propio resultado
const emailCount = new Map();
for (const c of result.contacts) if (c.email_norm && !c.shared_email) inc(emailCount, c.email_norm);
const duplicatedEmails = [...emailCount].filter(([, n]) => n > 1);

// ───────── informe ─────────
const L = counts.by_label;
const fmt = (n) => String(n).padStart(3);
const lines = [
  '# Informe de resolución de identidad',
  '',
  '> Generado por `npm run data:resolve`. Todos los números salen de las tablas de origen y se comparan con `data/ground_truth.json`.',
  '',
  `**De ${counts.source_rows} filas de origen** (${counts.unique_rows} únicas tras plegar ${L.pass0_exact_duplicate} duplicados exactos) salen **${counts.contacts} contactos**; la verdad de referencia dice que hay **${truth.totals.true_persons} personas reales**.`,
  '',
  '## Filas por pasada',
  '| Etiqueta (match_method) | Filas | Qué significa |',
  '|---|---|---|',
  `| pass0_exact_duplicate | ${L.pass0_exact_duplicate} | Copia exacta de otra fila: se pliega sobre la primera |`,
  `| pass1_email | ${L.pass1_email} | Mismo email normalizado (fusión automática) |`,
  `| pass2_phone | ${L.pass2_phone} | Sin email, mismo teléfono (fusión automática) |`,
  `| pass3_phone_flag | ${L.pass3_phone_flag} | Mismo teléfono, emails distintos: fusiona y marca para revisar |`,
  `| pass4_review_queued | ${L.pass4_review_queued} | En la cola de revisión: NO se fusionan |`,
  `| pass5_unique | ${L.pass5_unique} | Nada coincide: contacto propio |`,
  `| **Total** | **${Object.values(L).reduce((a, n) => a + n, 0)}** | |`,
  '',
  '## Cola de revisión',
  `${result.reviews.length} pares. Por motivo: ${Object.entries(counts.reviews_by_reason).map(([k, v]) => `\`${k}\` ${v}`).join(', ') || 'ninguno'}.`,
  `Según la verdad de referencia, ${reviewTruth.mismaPersona} de esos pares son la misma persona y ${reviewTruth.personasDistintas} son personas distintas (por eso no se fusionan solos).`,
  '',
  '## Exactitud frente a la verdad de referencia',
  `- Pares de filas fusionadas que SÍ son la misma persona (aciertos): **${TP}**`,
  `- Pares fusionados que son personas distintas (**falsas fusiones**): **${FP}**`,
  `- Pares de la misma persona que NO se fusionaron (omisiones): **${FN}**`,
  `- Precisión: **${(100 * TP / (sameContact || 1)).toFixed(1)} %** · Cobertura: **${(100 * TP / (samePerson || 1)).toFixed(1)} %**`,
  falseMerged.length
    ? `- ⚠ Contactos que mezclan personas distintas: ${falseMerged.map(([c, s]) => `#${c} (${[...s].map((p) => kindOf.get(p)).join(' + ')})`).join(', ')}`
    : '- Ningún contacto mezcla personas distintas.',
  '',
  '## Personas reales según cómo quedaron (por tipo)',
  '| Tipo | Personas | En un solo contacto | Partidas en varios | Contactos de más |',
  '|---|---|---|---|---|',
  ...Object.entries(byKind).sort().map(([k, v]) => `| ${k} | ${v.personas} | ${v.enteras} | ${v.partidas} | ${v.extra} |`),
  `| **Total** | ${truth.totals.true_persons} | | | **${extraContacts}** |`,
  '',
  `Contactos (${counts.contacts}) = personas reales (${truth.totals.true_persons}) + contactos de más (${extraContacts}). El "de más" es el tamaño del problema de identidad que el CRM NO puede resolver solo: personas sin ninguna clave en común entre ficheros (\`multi_sc\`), el mismo nombre y ciudad con otro teléfono (\`hard_pair\`, van a revisión) y tickets de tienda sin email (partidas en \`single_s\` / \`multi_*\`).`,
  '',
  '## Lo que la normalización no pudo interpretar (nulos por campo)',
  '| Campo | Filas |',
  '|---|---|',
  ...Object.entries(nulls).sort().map(([k, v]) => `| ${k} | ${v} |`),
  '',
  '## Otros datos',
  `- Contactos con email compartido (familia): ${counts.shared_email_contacts}`,
  `- Contactos fusionados con confianza media (para revisar): ${counts.flagged_contacts}`,
  `- Filas sin fecha utilizable (sin interacción): ${counts.rows_without_usable_date}`,
  `- Interacciones creadas: ${result.interactions.length}`,
  `- Emails (no compartidos) repetidos en más de un contacto: ${duplicatedEmails.length}`,
  '',
];
fs.writeFileSync(path.join(ROOT, 'data', 'resolution_report.md'), lines.join('\n'), 'utf8');
console.log(lines.join('\n'));

if (duplicatedEmails.length) { console.error('ERROR: hay emails no compartidos repetidos'); process.exit(1); }
if (DRY) { console.log('\n(--dry-run: no se ha escrito nada en la base de datos)'); process.exit(0); }

// ───────── escritura en la base de datos ─────────
async function del(table, col) {
  const { error } = await supabase.from(table).delete().gte(col, 0);
  if (error) throw new Error(`borrar ${table}: ${error.message}`);
}
async function insert(table, rows) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from(table).insert(rows.slice(i, i + 200));
    if (error) throw new Error(`insertar ${table}: ${error.message}`);
  }
}
await del('interaction', 'interaction_id');
await del('review_queue', 'review_id');
await del('contact_source_link', 'link_id');
await del('contact', 'contact_id');
await insert('contact', result.contacts);
await insert('contact_source_link', result.links.map((l) => ({ ...l, source_row_id: String(l.source_row_id) })));
await insert('interaction', result.interactions.map((i) => ({ ...i, source_row_id: String(i.source_row_id) })));
await insert('review_queue', result.reviews);

for (const [table, expected] of [['contact', result.contacts.length], ['contact_source_link', result.links.length],
  ['interaction', result.interactions.length], ['review_queue', result.reviews.length]]) {
  const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  console.log(`${table}: esperado ${expected} -> base ${count} [${count === expected ? 'OK' : 'NO COINCIDE'}]`);
  if (count !== expected) process.exitCode = 1;
}
