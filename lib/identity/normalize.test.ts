import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normEmail, normPhone, normName, parseDate, parseDateTime, parseAmount, namesCompatible,
} from './normalize.ts';

test('normEmail: recorta, minúsculas y quita +etiqueta; no adivina', () => {
  assert.equal(normEmail('  Ana.Lopez@Example.COM '), 'ana.lopez@example.com');
  assert.equal(normEmail('ana+tenis@example.org'), 'ana@example.org');
  assert.equal(normEmail('a.b@example.net'), 'a.b@example.net'); // los puntos NO se tocan
  assert.equal(normEmail(''), null);
  assert.equal(normEmail('no-es-un-email'), null);
  assert.equal(normEmail('dos@@example.com'), null);
  assert.equal(normEmail('con espacio@example.com'), null);
  assert.equal(normEmail(null), null);
});

test('normPhone: formatos habituales → 9 dígitos; lo demás → null', () => {
  assert.equal(normPhone('612 345 678'), '612345678');
  assert.equal(normPhone('+34 612345678'), '612345678');
  assert.equal(normPhone('(+34) 612 345 678'), '612345678');
  assert.equal(normPhone('612-34-56-78'), '612345678');
  assert.equal(normPhone('0034612345678'), '612345678');
  assert.equal(normPhone('912345678'), null);   // fijo, no móvil
  assert.equal(normPhone('61234'), null);       // incompleto
  assert.equal(normPhone('llamar a Ana'), null);
  assert.equal(normPhone(''), null);
});

test('normName: sin tildes, minúsculas, espacios; teléfono en el nombre → null', () => {
  assert.equal(normName('María  LÓPEZ '), 'maria lopez');
  assert.equal(normName('MARÍA LÓPEZ'), 'maria lopez');
  assert.equal(normName('maria lopez'), 'maria lopez');
  assert.equal(normName('612 345 678'), null);  // un teléfono no es un nombre
  assert.equal(normName('   '), null);
  assert.equal(normName('Ana_99'), null);
});

test('parseDate / parseDateTime: dos formatos, fechas reales, nunca mm/dd', () => {
  assert.equal(parseDate('2026-03-14'), '2026-03-14');
  assert.equal(parseDate('14/03/2026'), '2026-03-14');
  assert.equal(parseDate('31/02/2026'), null);  // no existe
  assert.equal(parseDate('2026-13-01'), null);
  assert.equal(parseDate('03/14/2026'), null);  // formato mm/dd: se rechaza, no se adivina
  assert.equal(parseDate('ayer'), null);
  assert.equal(parseDateTime('2026-03-14 18:00'), '2026-03-14T18:00:00');
  assert.equal(parseDateTime('2026-03-14'), '2026-03-14T00:00:00');
  assert.equal(parseDateTime('2026-03-14 25:00'), null);
});

test('parseAmount: solo números con punto', () => {
  assert.equal(parseAmount('16.00'), 16);
  assert.equal(parseAmount('4.5'), 4.5);
  assert.equal(parseAmount('12,50'), null);     // coma decimal: no se adivina
  assert.equal(parseAmount('gratis'), null);
});

test('namesCompatible: erratas sí, personas distintas no (Ana ≠ Eva)', () => {
  assert.equal(namesCompatible('maria lopez', 'maria lopez perez'), true);
  assert.equal(namesCompatible('carlos ruiz', 'carlo ruiz'), true);    // errata de 1 letra en un nombre largo
  assert.equal(namesCompatible('ana gomez', 'eva gomez'), false);
  assert.equal(namesCompatible('carlos ruiz', 'lucas ruiz'), false);
  assert.equal(namesCompatible(null, 'ana gomez'), true);              // desconocido no contradice
});
