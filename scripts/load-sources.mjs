// Carga los tres CSV (data/) en las tablas de origen de Supabase, SIN limpiar nada:
// las fuentes se guardan tal como llegaron. Idempotente: vacía las tres tablas y las vuelve a llenar.
// src_row_id = número de fila de datos del CSV (1..n), así ground_truth.json y la base coinciden.
//
// Uso:  npm run data:load      (lee SUPABASE_* de .env.local; la clave solo se usa aquí, en el servidor)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local');
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

// Lector CSV mínimo (RFC 4180): comillas dobles, comas y saltos de línea dentro de campos.
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const JOBS = [
  { file: 'bookings.csv', table: 'source_bookings' },
  { file: 'shop_sales.csv', table: 'source_shop' },
  { file: 'class_signups.csv', table: 'source_classes' },
];

for (const { file, table } of JOBS) {
  const [header, ...body] = parseCsv(fs.readFileSync(path.join(ROOT, 'data', file), 'utf8'));
  const records = body.map((r, i) => {
    const o = { src_row_id: i + 1 };
    header.forEach((h, j) => { o[h] = r[j] ?? ''; });
    return o;
  });

  const del = await supabase.from(table).delete().gte('src_row_id', 0);
  if (del.error) throw new Error(`${table}: borrar -> ${del.error.message}`);

  for (let i = 0; i < records.length; i += 200) {
    const ins = await supabase.from(table).insert(records.slice(i, i + 200));
    if (ins.error) throw new Error(`${table}: insertar -> ${ins.error.message}`);
  }

  const { count, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
  if (error) throw new Error(`${table}: contar -> ${error.message}`);
  const ok = count === records.length ? 'OK' : 'NO COINCIDE';
  console.log(`${table}: CSV ${records.length} filas -> base ${count} filas  [${ok}]`);
  if (count !== records.length) process.exitCode = 1;
}
