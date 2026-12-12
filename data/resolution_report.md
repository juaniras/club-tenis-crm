# Informe de resolución de identidad

> Generado por `npm run data:resolve`. Todos los números salen de las tablas de origen y se comparan con `data/ground_truth.json`.

**De 670 filas de origen** (655 únicas tras plegar 15 duplicados exactos) salen **260 contactos**; la verdad de referencia dice que hay **239 personas reales**.

## Filas por pasada
| Etiqueta (match_method) | Filas | Qué significa |
|---|---|---|
| pass0_exact_duplicate | 15 | Copia exacta de otra fila: se pliega sobre la primera |
| pass1_email | 432 | Mismo email normalizado (fusión automática) |
| pass2_phone | 98 | Sin email, mismo teléfono (fusión automática) |
| pass3_phone_flag | 12 | Mismo teléfono, emails distintos: fusiona y marca para revisar |
| pass4_review_queued | 22 | En la cola de revisión: NO se fusionan |
| pass5_unique | 91 | Nada coincide: contacto propio |
| **Total** | **670** | |

## Cola de revisión
21 pares. Por motivo: `shared_email_different_names` 11, `same_name_same_city` 10.
Según la verdad de referencia, 6 de esos pares son la misma persona y 15 son personas distintas (por eso no se fusionan solos).

## Exactitud frente a la verdad de referencia
- Pares de filas fusionadas que SÍ son la misma persona (aciertos): **1014**
- Pares fusionados que son personas distintas (**falsas fusiones**): **0**
- Pares de la misma persona que NO se fusionaron (omisiones): **52**
- Precisión: **100.0 %** · Cobertura: **95.1 %**
- Ningún contacto mezcla personas distintas.

## Personas reales según cómo quedaron (por tipo)
| Tipo | Personas | En un solo contacto | Partidas en varios | Contactos de más |
|---|---|---|---|---|
| family_child | 8 | 8 | 0 | 0 |
| family_parent | 5 | 5 | 0 | 0 |
| hard_pair | 6 | 0 | 6 | 6 |
| homonym_b | 4 | 4 | 0 | 0 |
| homonym_c | 4 | 4 | 0 | 0 |
| multi_bc | 25 | 25 | 0 | 0 |
| multi_bs | 40 | 38 | 2 | 2 |
| multi_bsc | 17 | 15 | 2 | 2 |
| multi_sc | 8 | 0 | 8 | 9 |
| single_b | 40 | 40 | 0 | 0 |
| single_c | 35 | 35 | 0 | 0 |
| single_s | 35 | 33 | 2 | 2 |
| two_emails | 12 | 12 | 0 | 0 |
| **Total** | 239 | | | **21** |

Contactos (260) = personas reales (239) + contactos de más (21). El "de más" es el tamaño del problema de identidad que el CRM NO puede resolver solo: personas sin ninguna clave en común entre ficheros (`multi_sc`), el mismo nombre y ciudad con otro teléfono (`hard_pair`, van a revisión) y tickets de tienda sin email (partidas en `single_s` / `multi_*`).

## Lo que la normalización no pudo interpretar (nulos por campo)
| Campo | Filas |
|---|---|
| reservas.email: vacío | 15 |
| reservas.nombre: ilegible | 8 |
| tienda.email: vacío | 10 |

## Otros datos
- Contactos con email compartido (familia): 13
- Contactos fusionados con confianza media (para revisar): 12
- Filas sin fecha utilizable (sin interacción): 0
- Interacciones creadas: 655
- Emails (no compartidos) repetidos en más de un contacto: 0
