# ADR 0001 · Multi-tenancy fail-closed

- Estado: Aceptado
- Fecha: 2026-12-14
- Referencias: ROADMAP §6 y §13

## Contexto
Todos los clientes comparten un solo programa, una sola base y un solo despliegue. El riesgo principal es que los datos de un comercio aparezcan en otro ("fuga entre clientes"). Un error así no se evita confiando en que cada consulta se escriba bien.

## Decisión
El aislamiento se aplica por defecto en la capa de datos y falla cerrado: si no se sabe de qué cliente es una operación, no se ejecuta.

- Todo documento de negocio lleva `tenantId` obligatorio. `Tenant` y `JobLock` quedan fuera del plugin.
- El tenant actual viaja en `AsyncLocalStorage` (`server/core/tenantContext.js`) y se propaga en HTTP, cron y eventos.
- `tenantPlugin` (Mongoose) inyecta `tenantId` y lanza error si no hay tenant en el contexto. Cubre `find*`, `countDocuments`, `aggregate`, `save`, `insertMany`, updates, deletes y `bulkWrite`.
- `bypassTenantScope` existe solo para SuperAdmin y scripts, y siempre se declara de forma explícita.
- `registerPlugins.js` es el primer import del servidor, de los scripts y de los tests, para que el plugin esté registrado antes de compilar los modelos.
- Los índices empiezan por `tenantId`.
- Antes del login el tenant se resuelve por slug y solo se expone marca y sucursales. Después, `X-Tenant-Slug` tiene que coincidir con el tenant del JWT: el header solo no da acceso.

## Consecuencias
- Los tests de aislamiento son obligatorios (Fase 1) y corren en CI. Meta: cobertura de `server/core` ≥ 80 %.
- Olvidarse del contexto produce un error visible en lugar de datos cruzados.
- Cron y listeners de eventos abren el contexto de cada tenant explícitamente.
- Los scripts que operan entre tenants (`seed-demo`, `create-tenant`) declaran el bypass.

## Alternativas consideradas
- Filtrar `tenantId` a mano en cada consulta: descartada, depende de la disciplina en cada PR.
- Una base de datos por tenant: se reserva para la Fase 7 ("base dedicada"); hoy suma costo y trabajo operativo.
