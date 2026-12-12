# L03 — Checklist de entrega (TP Final GraphQL)

**Responsable:** Luca Aversano
**Revisado:** 11/12/2026 sobre `dev` en `9d09af5` (incluye los PR #90, #91 y #92)
**Entrega:** 21/12/2026

Estados posibles:

- **Integrado:** spec e implementación en `dev`, con el cambio OpenSpec archivado.
- **Verificado:** lo ejecuté y funcionó.
- **No verificado:** no lo pude ejecutar.
- **Pendiente:** falta hacerlo.
- **Falla:** se ejecutó y falló.

## Funcionalidades F01–F10

Todas integradas en `dev`, cada una con su cambio OpenSpec archivado.

| ID | Spec archivada | PR spec / impl | Estado |
|---|---|---|---|
| F01 | `f01-endpoint-graphql` | #22 / #23 | Integrado |
| F02 | `f02-catalogo-filtros` | #43 / #45 | Integrado |
| F03 | `f03-precio-dominio` | #44 / #46 | Integrado |
| F04 | `f04-crear-pedido` | #37 / #47 | Integrado |
| F05 | `f05-seguimiento-pedido` | #32 / #58 | Integrado |
| F06 | `f06-cola-pedidos` | #34 / #59 | Integrado |
| F07 | `f07-resenas` | #57 / #66 | Integrado |
| F08 | `f08-autenticacion-graphql` | #52 / #53 | Integrado |
| F09 | `f09-administracion-reportes` | #77 / #79 | Integrado |
| F10 | `f10-dataloader-pedidos` | #38 / #61 | Integrado |

## Controles S25–S32

Todos integrados en `dev`. Además, `SEGURIDAD-GRAPHQL.md` tiene las 8 secciones.

| ID | PR spec / impl | Estado |
|---|---|---|
| S25 | #55 / #56 | Integrado |
| S26 | #50 / #51 | Integrado |
| S27 | #24 / #28 | Integrado |
| S28 | #27 / #29, #30, #31 | Integrado |
| S29 | #33 / #35 | Integrado |
| S30 | #36 / #60 | Integrado |
| S31 | #48 / #49 | Integrado |
| S32 | #39 / #40 | Integrado |

## Cliente y E2E

Todo integrado, con su cambio OpenSpec archivado: C01–C08 y E03–E05.

- C08 retiró el REST legado (PR #86).
- Hay specs de Playwright en `tests/e2e/`: `cliente`, `barra` y `seguimiento`.

## Requisitos técnicos

| Requisito | Estado | Evidencia |
|---|---|---|
| 24 controles TP4 | Verificado (estático) | `npm run check:security`: 37/37 críticos. |
| TypeScript estricto sin `any` | Verificado | `npm run typecheck` OK. Solo hay `any` en `src/graphql/generated/`, que es salida de Codegen. |
| Codegen reproducible | Verificado | Sin diferencias salvo fines de línea en Windows. |
| Zod, Apollo 4, DataLoader | Integrado | `package.json`: zod 4.1.12, @apollo/server 4.13.0, dataloader 2.2.3. |
| Excepciones REST | Integrado | Solo `GET /api/salud` y `/api/admin` (imágenes) en `src/app.ts`. |
| Suites Vitest/Supertest con DB | Verificado en Windows, con fallas de portabilidad | `npm test`: 694/706. `test:seguridad`: 440/448. Las 20 fallas son de Windows ([informe de reproducibilidad en Windows](reproducibilidad-windows.md)). Falta confirmar en Linux o Docker que quedan en verde. |
| Playwright E2E | Verificado | `npm run test:e2e`: 6/6 en Windows, sobre `9d09af5`. |
| Arranque Docker | Verificado | `up --build --wait` *healthy*. `/api/salud` y `/graphql` responden 200 (proyecto aislado, `9d09af5`). |
| Pruebas en Windows | **Falla** | 5 defectos de portabilidad reproducibles, detallados en el [informe de reproducibilidad en Windows](reproducibilidad-windows.md). |
| OpenSpec `validate --all --strict` | Verificado | 23/23 specs válidas, ejecutado por Conrado en Windows sobre `031caff` (12/12/2026). |

## Documentación y evidencias (D03–D05)

| Entregable | Estado | Qué falta |
|---|---|---|
| README: instalación y tests (L01) | Integrado (#90) | Nada. |
| README: operaciones GraphQL (L05) | Integrado (#92) | Agregar el link al video. |
| `REST-VS-GRAPHQL.md` (D03) | Integrado (#89) | Medición REST y GraphQL incluidas; revisar que entre en una página. |
| `SEGURIDAD-GRAPHQL.md` | Integrado | 8 secciones. |
| `USO-DE-IA.md` | Integrado (#87, #91) | 12 episodios, 5 de ellos sobre fallas 25–32 (26, 28, 30, 31 y 32). Los textos de pedido y las sesiones de los episodios 2 a 5 quedan en la sesión de Codex de Vladimir, no exportada; el mínimo de sesiones se cubre con `docs/sesiones/`. |
| `docs/sesiones/` (3 sesiones) | Integrado (#91) | Conrado exportó C06 (spec), F10 (TDD) y S30 (seguridad). Luca las revisó el 11/12: no hay mails, URLs con credenciales, tokens largos, rutas personales ni cookies sin depurar. |
| Video de 3–5 minutos | **Pendiente** | Grabarlo y enlazarlo desde el README. |
| Trazabilidad RED/GREEN | Integrada en `tasks.md` | Muestrear que cada PR de implementación tenga commits de test (rojo) y feat (verde). |

## Entrega (E06)

- [ ] Confirmar con la cátedra el nombre de la rama de entrega: la consigna dice `main` y el repo usa `master`.
- [ ] PR final `dev` → `master`, revisado por otro integrante.
- [ ] Correr las suites completas en Linux o Docker para confirmar el verde sin los defectos de Windows. En Windows: E2E 6/6, `npm test` 694/706, `test:seguridad` 440/448.
- [ ] Cargar el link y el SHA en el Google Sheet antes del 21/12.
