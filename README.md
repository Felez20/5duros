# 五Duros

App de finanzas personales basada en el método Kakebo. Web instalable (PWA) para iPhone, iPad y ordenador.

La documentación del producto (visión, reglas, diseño, arquitectura y decisiones) vive en el proyecto de Claude; este repositorio contiene solo el código.

## Estado

**Iteración 2: uso diario** (sobre el núcleo de la iteración 1).

- Apuntar con teclado numérico (iPhone) o campo de texto e Intro (iPad y ordenador), cuadrícula de conceptos por categoría, fecha y descripción.
- Ver día, semana y mes con el monedero; cuadrícula días × categorías en pantallas anchas.
- Editar y borrar gastos; conceptos (añadir, renombrar, ocultar, ordenar); apariencia y redondeo.
- Datos solo en el dispositivo (IndexedDB con Dexie). Interfaz con Preact.
- Presupuesto ④ provisional en Ajustes hasta que llegue Preparar el mes (iteración 3).

La página de comprobaciones de cálculo sigue en `pruebas.html`.

**Iteración 1: núcleo de cálculo y calendario.**

| Pieza | Fichero | Qué hace |
| --- | --- | --- |
| Importes | `src/core/money.ts` | Céntimos enteros, lectura de lo que se escribe y formato 1.234,56 € |
| Calendario | `src/core/calendar.ts` | Meses que empiezan el primer lunes, semanas de lunes a domingo, año Kakebo, hora de Madrid |
| Mes | `src/core/month.ts` | ① a ⑤, monedero semanal, saldo, reparto, ahorro, facturas, hucha |
| Año | `src/core/year.ts` | Totales anuales, porcentajes y gráfico de 100 porciones |
| Revisión | `src/review/` | Página para comprobar los cálculos desde el iPhone o iPad |
| Datos | `src/data/` | Base de datos local y operaciones (validan RN2 y RN3, borrados marcados) |
| App | `src/app/` | Pantallas: Apuntar, Ver, Ajustes |

Las pruebas (`tests/`) cubren los criterios de aceptación CA-C1 a CA-C10 y CA-P1 a CA-P6.

## Publicación

Cada cambio en `main` ejecuta las pruebas y, si pasan, publica en GitHub Pages (`.github/workflows/publicar.yml`). Si una prueba de cálculo falla, no se publica.

## Para desarrolladores

```
npm ci
npm test
npm run dev
```
