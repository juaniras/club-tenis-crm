# Defectos inyectados a propósito (verdad de referencia)

> Todos los datos son **inventados**. Emails solo en dominios reservados (`example.com/.org/.net`).
> Generado por `scripts/generate-data.mjs` (semilla 20261212). Los conteos de abajo se **miden** sobre los CSV finales; el script falla si no coinciden con lo previsto.
> `ground_truth.json` guarda qué persona real hay detrás de cada fila, para comprobar la resolución de identidad.

## Volumen
| Fichero | Filas (con duplicados) | Filas únicas |
|---|---|---|
| bookings.csv (reservas de pista) | 400 | 392 |
| shop_sales.csv (tienda/cafetería) | 150 | 146 |
| class_signups.csv (clases) | 120 | 117 |
| **Total** | **670** | 655 |

Personas reales distintas detrás de las filas: **239**.

## Defectos pedidos (conteos exactos)
| Defecto | Cantidad |
|---|---|
| Personas que aparecen en más de un fichero (con escritura inconsistente) | **90** (40 reservas+tienda, 25 reservas+clases, 17 en los tres, 8 tienda+clases) |
| Personas con dos emails distintos y el mismo teléfono (solo reservas) | **12** |
| Filas con email vacío | **25** (15 reservas + 10 tienda) |
| Filas con un teléfono escrito en el campo nombre | **8** (reservas) |
| Filas duplicadas exactas | **15** (8 reservas + 4 tienda + 3 clases) |
| Formatos de fecha | reservas `yyyy-mm-dd hh:mm`, tienda `dd/mm/yyyy`, clases `yyyy-mm-dd` |

## Defectos de escritura (filas afectadas)
| Tipo | Filas |
|---|---|
| Email con mayúsculas mezcladas | 62 |
| Email con espacio al principio o al final | 38 |
| Email con `+etiqueta` | 30 |
| Nombre en MAYÚSCULAS | 71 |
| Nombre en minúsculas | 41 |
| Nombre sin tildes (cuando las tenía) | 18 |
| Nombre con doble espacio | 32 |
| Nombre con espacio final | 28 |
| Teléfono `612 345 678` | 178 |
| Teléfono `+34…` | 68 |
| Teléfono `612-34-56-78` | 54 |
| Teléfono `(+34) 612 345 678` | 49 |
| Teléfono limpio `612345678` | 160 |

## Casos difíciles añadidos (para poner a prueba la regla de identidad)
| Caso | Personas | Qué debería pasar |
|---|---|---|
| **Familias**: un adulto y menores que reservan con el mismo email y teléfono | 5 familias, 13 personas | El email idéntico NO debe fusionar si los nombres son claramente distintos → cola de revisión |
| **Mismo nombre y ciudad, otro teléfono, sin email en clases** (misma persona real) | 6 | Pase 4: no fusiona, va a cola de revisión |
| **Homónimos**: dos personas distintas, mismo nombre y ciudad | 4 pares | Pase 4: va a cola de revisión; NO es la misma persona |
| **Tienda + clases sin clave común** (email en tienda, solo móvil en clases) | 8 | Irresolubles por diseño: quedan como contactos separados |
| **Filas de tienda sin email** (sin nombre ni teléfono) | 10 | Irresolubles: contacto propio cada una |
| **Consentimiento retirado**: opt-in 'yes' en filas antiguas y 'no' en las nuevas | 8 | Gana la declaración más reciente |

## Personas por combinación de ficheros
| Ficheros | Personas |
|---|---|
| bookings+classes+shop | 17 |
| bookings+classes | 31 |
| bookings+shop | 40 |
| bookings | 69 |
| classes+shop | 8 |
| classes | 39 |
| shop | 35 |

## Personas por tipo (según cómo se generaron)
| Tipo | Personas |
|---|---|
| multi_bs | 40 |
| multi_bc | 25 |
| multi_bsc | 17 |
| multi_sc | 8 |
| two_emails | 12 |
| family_parent | 5 |
| family_child | 8 |
| hard_pair | 6 |
| homonym_b | 4 |
| homonym_c | 4 |
| single_b | 40 |
| single_s | 35 |
| single_c | 35 |

## Consentimiento (campo `marketing_optin`)
Solo lo traen reservas y clases (formularios). Valores: `yes`, `no` o vacío (no preguntado). La tienda no lo recoge: quien solo aparece en tienda **no tiene consentimiento** y nunca entra en una audiencia.
