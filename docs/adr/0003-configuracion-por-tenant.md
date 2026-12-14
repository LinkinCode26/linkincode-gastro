# ADR 0003 · Configuración por tenant

- Estado: Aceptado
- Fecha: 2026-12-14
- Referencias: ROADMAP §1, §2, §5 y §10

## Contexto
Un solo programa base atiende comercios con rubros, cajas y reglas distintas. Si cada diferencia se resuelve con código a medida, el producto se bifurca y deja de ser mantenible por un equipo de 4 personas.

## Decisión
Cada cliente es una configuración. Cada necesidad nueva se resuelve en este orden:
1. Configuración.
2. Adaptador o plugin.
3. Funcionalidad genérica detrás de un feature flag.

Si ninguna aplica, se discute en un ADR antes de programar.

- El contrato es el esquema Zod v1 de `server/core/configSchemas.js`: marca, módulos activos, sucursales y turnos, formato de la caja (`pos`), reglas por módulo (`rules`), terminología y límites.
- `configEngine.js` valida la configuración, completa los defaults y la cachea.
- Las altas se hacen con `server/scripts/create-tenant.js`, desde una plantilla de `server/config/templates/` o clonando otro tenant.
- Plantillas iniciales: `gama-intermedia` (Margin), `gama-alta` (Margin + Flow) y `cafeteria-delivery` (Loyal).
- `tenantId` es también el slug de acceso: minúsculas, números y guiones. Reservados: `www`, `api`, `admin`.
- Los textos que lee el comerciante viven en `client/src/texts/es-AR.js` y `terminology` los sobrescribe por tenant.
- La marca solo cambia `--color-brand` y `--color-brand-soft`. Los colores de estado no cambian con la marca.
- Los cambios al esquema se versionan (`pos.mappingVersion`) y no pueden romper configuraciones existentes.

## Consecuencias
- Meta: 0 código por cliente y 0 forks; alta de un tenant en menos de 15 minutos.
- Todo lo configurable pasa por el esquema, que además documenta lo que se puede variar.
- Las configuraciones inválidas se rechazan al crear el tenant, no en producción.

## Alternativas consideradas
- Código específico por cliente o rama por cliente: descartada, es el riesgo "código por cliente" del ROADMAP §13.
- Configuración libre sin esquema: descartada, no se puede validar ni evolucionar.
