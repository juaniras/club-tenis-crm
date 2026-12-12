import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, toRecords } from './resolve.ts';
import type { RawBooking, RawClass, RawShop } from './resolve.ts';

const b = (id: number, name: string, email: string, phone: string, o: Partial<RawBooking> = {}): RawBooking => ({
  src_row_id: id, booking_id: `B-${id}`, player_name: name, email, phone, city: 'Madrid', court: 'Pista 1',
  booked_at: '2026-01-10 18:00', price_eur: '16.00', marketing_optin: '', ...o,
});
const s = (id: number, email: string, o: Partial<RawShop> = {}): RawShop => ({
  src_row_id: id, ticket_id: `T-${id}`, customer_email: email, sold_at: '11/01/2026', product: 'Grip', amount_eur: '9.90', ...o,
});
const c = (id: number, name: string, mobile: string, o: Partial<RawClass> = {}): RawClass => ({
  src_row_id: id, signup_id: `S-${id}`, full_name: name, mobile, city: 'Madrid', level: 'intermedio', plan: 'mensual',
  signed_up_on: '2026-01-12', amount_eur: '55.00', marketing_optin: '', ...o,
});
const run = (B: RawBooking[] = [], S: RawShop[] = [], C: RawClass[] = []) => {
  const { recs } = toRecords(B, S, C);
  return resolve(recs);
};

test('pasada 1: mismo email (con mayúsculas, espacios y +etiqueta) = una persona', () => {
  const r = run([b(1, 'María López', 'maria@example.com', '611111111'), b(2, 'MARIA  LOPEZ', ' Maria+club@EXAMPLE.com ', '611 111 111')]);
  assert.equal(r.contacts.length, 1);
  assert.deepEqual(r.links.map((l) => l.match_method), ['pass1_email', 'pass1_email']);
  assert.equal(r.interactions.length, 2);
});

test('pasada 1: familia (mismo email, nombres distintos) NO se fusiona y va a revisión', () => {
  const r = run([
    b(1, 'Carlos Ruiz', 'ruiz@example.com', '622222222'), b(2, 'Carlos Ruiz', 'ruiz@example.com', '622222222'),
    b(3, 'Lucas Ruiz', 'ruiz@example.com', '622222222'),
  ]);
  assert.equal(r.contacts.length, 2);
  assert.equal(r.reviews.length, 1);
  assert.equal(r.reviews[0].reason, 'shared_email_different_names');
  assert.ok(r.contacts.every((x) => x.shared_email));
});

test('nombres cortos distintos (Ana / Eva) con el mismo email NO se confunden', () => {
  const r = run([b(1, 'Ana Gómez', 'g@example.com', '633333333'), b(2, 'Eva Gómez', 'g@example.com', '633333333')]);
  assert.equal(r.contacts.length, 2);
});

test('pasada 2: fila sin email con el mismo teléfono se une al contacto', () => {
  const r = run([b(1, 'Pablo Sanz', 'pablo@example.com', '644444444')], [], [c(1, 'PABLO SANZ', '(+34) 644 444 444')]);
  assert.equal(r.contacts.length, 1);
  assert.ok(r.links.every((l) => l.match_method === 'pass2_phone'));
});

test('pasada 2: un teléfono que encaja con VARIOS contactos compatibles no fusiona (ambiguo)', () => {
  // el nombre de la inscripción es ilegible (un teléfono), así que no ayuda a elegir entre los dos
  const r = run(
    [b(1, 'Carlos Ruiz', 'ruiz@example.com', '655555555'), b(2, 'Lucas Ruiz', 'ruiz@example.com', '655555555')],
    [], [c(1, '655 555 555', '655555555')],
  );
  assert.equal(r.contacts.length, 3);
  assert.ok(r.reviews.some((x) => x.reason === 'phone_matches_several_contacts'));
});

test('pasada 2: el nombre desempata entre miembros de una familia que comparten teléfono', () => {
  const r = run(
    [b(1, 'Carlos Ruiz', 'ruiz@example.com', '655555555'), b(2, 'Lucas Ruiz', 'ruiz@example.com', '655555555')],
    [], [c(1, 'Lucas Ruiz', '655555555')],
  );
  assert.equal(r.contacts.length, 2); // la inscripción se une a Lucas, no a Carlos
});

test('pasada 2: varias filas sin email del mismo teléfono y nombre = una persona', () => {
  const r = run([], [], [c(1, 'Elena Mora', '688 000 111'), c(2, 'ELENA MORA', '+34688000111')]);
  assert.equal(r.contacts.length, 1);
  assert.ok(r.links.every((l) => l.match_method === 'pass2_phone'));
});

test('pasada 3: mismo teléfono, emails distintos → fusiona y marca para revisar', () => {
  const r = run([
    b(1, 'Laura Gil', 'laura@example.com', '666666666'), b(2, 'Laura Gil', 'lgil88@example.net', '666 666 666'),
  ]);
  assert.equal(r.contacts.length, 1);
  assert.equal(r.contacts[0].needs_review, true);
  assert.ok(r.links.every((l) => l.match_method === 'pass3_phone_flag'));
});

test('pasada 3: mismo teléfono y emails distintos pero nombres distintos → no fusiona', () => {
  const r = run([b(1, 'Laura Gil', 'laura@example.com', '666666666'), b(2, 'Hugo Prieto', 'hugo@example.net', '666666666')]);
  assert.equal(r.contacts.length, 2);
  assert.equal(r.reviews[0].reason, 'same_phone_different_emails_names_differ');
});

test('pasada 4: mismo nombre y ciudad sin nada en común → cola de revisión, NO fusiona', () => {
  const r = run([b(1, 'Irene Cano', 'irene@example.com', '677777777')], [], [c(1, 'Irene Cano', '688888888')]);
  assert.equal(r.contacts.length, 2);
  assert.equal(r.reviews.length, 1);
  assert.equal(r.reviews[0].reason, 'same_name_same_city');
  assert.ok(r.links.every((l) => l.match_method === 'pass4_review_queued'));
});

test('pasada 5: lo que no coincide queda como contacto propio; tienda sin email también', () => {
  const r = run([b(1, 'Sara Moya', 'sara@example.com', '699999999')], [s(1, '')]);
  assert.equal(r.contacts.length, 2);
  assert.equal(r.counts.by_label.pass5_unique, 2);
});

test('pasada 0: duplicado exacto se pliega y no genera una segunda interacción', () => {
  const row = b(1, 'Nuria Ríos', 'nuria@example.com', '611222333');
  const r = run([row, { ...row, src_row_id: 2 }]);
  assert.equal(r.contacts.length, 1);
  assert.equal(r.interactions.length, 1);
  assert.equal(r.links[1].match_method, 'pass0_exact_duplicate');
});

test('consentimiento: gana la declaración más reciente', () => {
  const r = run([
    b(1, 'Raúl Peña', 'raul@example.com', '612121212', { booked_at: '2025-09-01 10:00', marketing_optin: 'yes' }),
    b(2, 'Raúl Peña', 'raul@example.com', '612121212', { booked_at: '2026-03-01 10:00', marketing_optin: 'no' }),
    b(3, 'Raúl Peña', 'raul@example.com', '612121212', { booked_at: '2026-05-01 10:00', marketing_optin: '' }),
  ]);
  assert.equal(r.contacts[0].consent_marketing, false);
  assert.equal(r.contacts[0].consent_date, '2026-03-01');
});

test('quien solo aparece en tienda no tiene consentimiento', () => {
  const r = run([], [s(1, 'tienda@example.com')]);
  assert.equal(r.contacts[0].consent_marketing, false);
  assert.equal(r.contacts[0].consent_source, null);
});

test('idempotente: dos ejecuciones dan exactamente el mismo resultado', () => {
  const B = [b(1, 'Marta Gil', 'm@example.com', '611000111'), b(2, 'Lucas Gil', 'm@example.com', '611000111')];
  assert.deepEqual(run(B, [s(1, 'm@example.com')]), run(B, [s(1, 'm@example.com')]));
});
