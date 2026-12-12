// Normalización: funciones PURAS que producen valores comparables a partir de lo que llegó.
// Regla de oro: si un valor no se puede interpretar con seguridad, devuelven null. Nunca adivinan.
// El valor original se conserva siempre en las tablas de origen; esto solo sirve para comparar.

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * Email comparable: recorta espacios, pasa a minúsculas y elimina la "+etiqueta".
 * Decisión: NO se quitan los puntos del usuario (no son equivalentes en todos los proveedores).
 */
export function normEmail(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim().toLowerCase();
  if (s === '') return null;
  const parts = s.split('@');
  if (parts.length !== 2) return null;
  let local = parts[0];
  const domain = parts[1];
  if (!local || /\s/.test(local)) return null;
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return null;
  const plus = local.indexOf('+');
  if (plus >= 0) local = local.slice(0, plus);
  if (local === '') return null;
  return `${local}@${domain}`;
}

/**
 * Móvil español comparable: 9 dígitos que empiezan por 6 o 7, sin prefijo de país.
 * Acepta espacios, guiones, paréntesis, "+34", "0034" y "34" delante.
 */
export function normPhone(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  if (s === '' || !/^[\d\s().+-]+$/.test(s)) return null;
  let d = s.replace(/[^\d+]/g, '');
  if (d.startsWith('+34')) d = d.slice(3);
  else if (d.startsWith('0034')) d = d.slice(4);
  else if (/^34[67]\d{8}$/.test(d)) d = d.slice(2);
  if (d.includes('+')) return null;
  return /^[67]\d{8}$/.test(d) ? d : null;
}

/**
 * Nombre comparable: minúsculas, sin tildes, espacios colapsados.
 * Devuelve null si el campo no es un nombre (vacío, con dígitos o símbolos): por ejemplo un teléfono
 * escrito en el campo nombre. No intenta rescatar el teléfono: esa fila ya tiene su propia columna.
 */
export function normName(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = stripAccents(raw).replace(/\s+/g, ' ').trim().toLowerCase();
  if (s === '') return null;
  if (!/^[a-z' .-]+$/.test(s)) return null;
  return s;
}

function validYmd(y: number, m: number, d: number): boolean {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
const p2 = (n: number) => String(n).padStart(2, '0');

/** Fecha 'YYYY-MM-DD' a partir de 'yyyy-mm-dd' o 'dd/mm/yyyy' (nunca 'mm/dd'). null si no es una fecha real. */
export function parseDate(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) { const [y, mo, d] = [+m[1], +m[2], +m[3]]; return validYmd(y, mo, d) ? `${y}-${p2(mo)}-${p2(d)}` : null; }
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) { const [d, mo, y] = [+m[1], +m[2], +m[3]]; return validYmd(y, mo, d) ? `${y}-${p2(mo)}-${p2(d)}` : null; }
  return null;
}

/** Marca de tiempo 'YYYY-MM-DDTHH:MM:00' desde 'yyyy-mm-dd hh:mm' (o solo fecha → 00:00). */
export function parseDateTime(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const s = raw.trim();
  const m = /^(\S+)(?: (\d{2}):(\d{2}))?$/.exec(s);
  if (!m) return null;
  const date = parseDate(m[1]);
  if (!date) return null;
  const hh = m[2] === undefined ? 0 : +m[2];
  const mm = m[3] === undefined ? 0 : +m[3];
  if (hh > 23 || mm > 59) return null;
  return `${date}T${p2(hh)}:${p2(mm)}:00`;
}

/** Importe en euros: solo '12', '12.5' o '12.50'. Con coma o texto, null (no se adivina). */
export function parseAmount(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const s = raw.trim();
  return /^\d+(\.\d{1,2})?$/.test(s) ? Number(s) : null;
}

/** Distancia de edición (Levenshtein) entre dos cadenas. */
export function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

/**
 * ¿Pueden ser la misma persona dos nombres normalizados? Solo compara el PRIMER nombre; el apellido no cuenta.
 * - null (desconocido) no contradice a nadie: devuelve true.
 * - Iguales → true.
 * - Si no, tolera erratas pequeñas pero proporcionales a la longitud: 1 letra si el nombre más corto tiene ≥5
 *   letras, 2 letras si tiene ≥8. Así "Ana" y "Eva" (2 letras de diferencia) NO se confunden.
 */
export function namesCompatible(a: string | null, b: string | null): boolean {
  if (a == null || b == null) return true;
  const fa = a.split(' ')[0];
  const fb = b.split(' ')[0];
  if (fa === fb) return true;
  const shortest = Math.min(fa.length, fb.length);
  const allowed = shortest >= 8 ? 2 : shortest >= 5 ? 1 : 0;
  return editDistance(fa, fb) <= allowed;
}
