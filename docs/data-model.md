# Modelo de datos (borrador v0) — Club de tenis ficticio

> Datos 100 % inventados. Nada real en ningún archivo ni commit.

## 1. ¿Qué es un cliente?
Una **persona** (jugador/a o socio/a), cliente o prospecto, en la misma tabla `contact`, distinguidos por `lifecycle_stage`.
Decisión: NO modelamos hogar ni empresa. Los menores/familias que reservan con el email del padre son justo el caso de "dos personas, un email" que la regla de identidad debe NO fusionar a ciegas (se explica en la regla).

## 2. Fuentes (cada una con su propio identificador y su propia idea de "quién es")
| Fuente | Una fila es | Identificador propio | Qué trae |
|---|---|---|---|
| `source_bookings` | una reserva de pista (web de reservas) | `booking_id` | player_name, email, phone, court, booked_at, price_eur |
| `source_shop` | un ticket de la tienda/cafetería | `ticket_id` | customer_email, sold_at, product, amount_eur (sin nombre ni teléfono) |
| `source_classes` | una inscripción a clase/academia | `signup_id` | full_name, mobile, level, signed_up_on (**sin email**) |

### Campos añadidos a las fuentes (adaptación al club de tenis)
- `city` en reservas y clases: sin ciudad no se puede aplicar el pase 4 (nombre + ciudad).
- `marketing_optin` en reservas y clases: son los dos formularios que preguntan por el consentimiento. La tienda no lo recoge, así que quien solo aparece en tienda no tiene consentimiento.
- `plan` e importe en clases: una clase de prueba gratuita convierte a la persona en *prospecto*; un plan de pago, en *cliente*.
- `src_row_id` (clave interna) en cada tabla de origen: las filas duplicadas exactas repiten el ID de origen, y las fuentes no se limpian ni se deduplican en origen.

## 3. Tablas
- `contact` — una fila por persona. PK `contact_id` (la mintea el CRM). `email_norm`, `phone_norm` son atributos de búsqueda, nunca PK. Incluye `lifecycle_stage`, consentimiento (`consent_marketing`, `consent_source`, `consent_date`) y `merged_into` (rastro del ID "muerto").
- `contact_source_link` — qué fila de origen se convirtió en qué persona, con `match_method` y `match_score`.
- `interaction` — todo lo que hizo la persona (reserva, compra, clase), con fecha, tipo, importe, canal y fuente.
- `review_queue` — pares de baja confianza (pass 4) que NO se fusionan.
- `segment` — definición de segmento como JSON (nunca las filas).
- Capa de negocio (tenis): `playing_level` y `preferred_slot` (franja horaria habitual) como atributos derivados/capturados.

## 4. Relaciones (en voz alta)
- Un contact tiene muchas interactions; una interaction pertenece a exactamente un contact.
- Un contact tiene muchos source links; una fila de origen resuelve a, como mucho, un contact.
- Las tablas `source_*` nunca apuntan a contact directamente: solo vía `contact_source_link`.

## 5. Regla de identidad (5 pasadas, de más a menos fiable)
1. Email normalizado idéntico → fusión automática (alta).
2. Sin email, teléfono normalizado idéntico → fusión automática (alta).
3. Mismo teléfono, emails distintos → fusión + marcada para revisar (media).
4. Mismo nombre normalizado + misma ciudad, sin email ni teléfono en común → NO fusiona; va a cola de revisión (baja).
5. Nada coincide → contacto propio, y se cuenta.

## 6. Decisiones tomadas
- **Emails con +etiqueta:** se eliminan en la normalización (`ana+tenis@gmail.com` = `ana@gmail.com`). Los puntos NO se tocan (no son equivalentes en todos los proveedores).
- **Emails compartidos (familia):** email idéntico fusiona automáticamente SALVO que los nombres normalizados sean claramente distintos; en ese caso NO fusiona y el par va a `review_queue`. Motivo: un padre que reserva pistas para sus hijos no debe colapsar a varias personas en una.
