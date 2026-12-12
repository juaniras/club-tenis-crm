import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
const s = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const sql = fs.readFileSync('supabase/migrations/004_segments_seed.sql', 'utf8');
const rows = [...sql.matchAll(/\(\s*'([^']+)',\s*'([^']+)',\s*'(\{.*?\})'::jsonb/gs)].map(m => ({ name: m[1], description: m[2], criteria: JSON.parse(m[3]) }));
await s.from('segment').delete().gte('segment_id', 0);
const { error } = await s.from('segment').insert(rows);
console.log(error ? 'ERROR ' + error.message : 'segmentos insertados: ' + rows.length);
