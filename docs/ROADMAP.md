# LinkinCode Gastro · Roadmap de Producto y Plataforma
Versión 1.3 definitiva (reconstruida)

## 1. Principio rector
Un solo programa base. Cada cliente es una configuración.

Cada necesidad nueva se resuelve en este orden:
1. Configuración.
2. Adaptador o plugin.
3. Funcionalidad genérica detrás de un feature flag.

Si ninguna aplica, se discute en un ADR antes de programar.
Equipo de 4 personas, MERN en JavaScript. Sin plazos: las fases marcan el orden.

## 2. Estrategia comercial
Primero se construye la base completa y después se sale a vender.
1. Contacto en el local o por mensaje.
2. Demo con datos ficticios y los módulos que interesen a ese comercio.
3. Si acepta: configuración, relevamiento y carga de datos (servicio facturable).
4. Suscripción mensual.

| Plantilla | Módulos |
|---|---|
| gama-intermedia | Margin |
| gama-alta | Margin + Flow |
| cafeteria-delivery | Loyal |

Cualquier combinación de módulos tiene que funcionar.

## 3. Módulos y aislamiento

| Parte | Contiene |
|---|---|
| Núcleo | Usuarios, insumos, recetas, compras, ventas, costos unitarios, historial de precios, unidades, importador |
| Margin | Costo por plato, márgenes, simulador, alertas |
| Flow | Conteos, stock teórico, desvíos, mermas |
| Loyal | Clientes, sellos, inactivos, campañas |

Reglas:
- Un módulo no importa código de otro. Se comunican por eventos.
- Las rutas de todos los módulos se montan al iniciar y un middleware `requireModule(id)` responde 403 según el tenant de cada petición.
- Cada job se programa una vez y recorre solo los tenants con el módulo activo, cada uno en su contexto.
- El cliente carga cada módulo con `React.lazy`.
- Apagar un módulo no borra sus datos.

```js
// server/core/modules/margin.manifest.js
export default {
  id: 'margin',
  basePath: '/api/margin',
  routes: marginRoutes,
  permissions: ['margin:read', 'margin:write', 'margin:simulate'],
  jobs: [{ name: 'margin-alerts', cron: '0 7 * * *', handler: runMarginAlerts }],
  settingsSchema: marginSettingsSchema,
  dashboard: { permission: 'margin:read', handler: ({ config }) => getDashboard(config.rules.margin) }
}
```

## 4. Estructura
Se mantiene la del repositorio. Se agregan:

```text
server/core/registerPlugins.js
server/models/   User, Sale, PriceSnapshot, AuditLog, JobLock   (Fase 1)
                 StockCount                                     (Fase 3)
                 Customer, StampEvent, Campaign, ErasureRequest (Fase 4)
server/routes/   catalog.js   (insumos y recetas, núcleo)
```

## 5. Configuración por tenant
El `tenantId` se usa también como slug de acceso.

```yaml
tenantId: parrilla-ejemplo
segment: gama-alta
plan: pro              # demo | pro
locale: es-AR
currency: ARS
branding: { name: Parrilla Ejemplo, primaryColor: '#1668E3' }
modules: { margin: true, flow: true, loyal: false }
branches:
  - { id: centro, name: Centro, shifts: [Mañana, Noche] }
pos:
  adapter: generic-csv
  localeFormat: { decimalSeparator: ',', thousandsSeparator: '.', encoding: utf-8 }
  columnMappings: { purchases: {}, sales: {}, recipes: {} }
rules:
  margin: { targetMargin: 65 }   # statusBands: 35 / 42 / 48 / 100; priceAlertPercent: 10, priceAlertDays: 30
  flow: { wasteAlertKg: 2, varianceTolerancePercent: 5, warehouses: [Depósito] }
  loyal: { inactiveDays: 45, stampsPerReward: 10, monthlyReactivationGoal: 40, stampCooldownMinutes: 15 }
terminology: {}
limits: { branches: 1, users: 5 }
```

## 6. Multi-tenant y seguridad
- `tenantId` obligatorio, propagado con `AsyncLocalStorage` en HTTP, cron y eventos.
- `tenantPlugin` falla si no hay tenant. `bypassTenantScope` solo para SuperAdmin y scripts.
- `Tenant` y `JobLock` quedan fuera del plugin.
- El plugin se registra antes de compilar modelos: `registerPlugins.js` es el primer import del servidor, los scripts y los tests.
- Cubre `find*`, `countDocuments`, `aggregate`, `save`, `insertMany`, updates, deletes y `bulkWrite`.
- Índices que empiezan por `tenantId`.
- Antes del login se resuelve el tenant por slug y se expone solo marca y sucursales.
- JWT corto, PIN y contraseñas con `bcryptjs`, rate limiting, validación con Zod y secretos fuera del repo.

## 7. Roles y permisos

| Permiso | Dueño | Chef | Depósito | Cajero |
|---|---|---|---|---|
| catalog:read | ✓ | ✓ | ✓ | |
| catalog:write | ✓ | ✓ | | |
| import:write | ✓ | | ✓ | |
| margin:read, margin:simulate | ✓ | ✓ | | |
| margin:write | ✓ | | | |
| flow:read, flow:write | ✓ | ✓ | ✓ | |
| loyal:stamp | ✓ | | | ✓ |
| loyal:campaign | ✓ | | | |
| loyal:data | ✓ | | | |
| users:manage, config:write | ✓ | | | |

SuperAdmin accede a todo.

## 8. API

| Ruta | Uso |
|---|---|
| GET /api/public/tenant/:slug | Marca y sucursales |
| POST /api/auth/login, GET /api/auth/me | Sesión y configuración |
| POST /api/auth/password | Cambiar la contraseña propia |
| /api/catalog/ingredients, /api/catalog/recipes | Datos compartidos |
| POST /api/import/:type/preview y /confirm | purchases, sales, recipes |
| GET /api/margin/dishes, /dishes/:id, /dishes/:id/history | Costo por plato, desglose e historial |
| GET /api/margin/ingredients/:id/history, /summary, /alerts | Historial de precios, KPIs y alertas |
| POST /api/margin/simulate | Simulador de suba de insumos |
| GET/POST /api/flow/counts | Conteos físicos (solo se agregan) |
| GET /api/flow/variance, /api/flow/stock | Desvío de un conteo y stock teórico de hoy |
| GET/POST /api/flow/waste | Mermas y despostes, valorizados en pesos |
| GET/POST/PATCH/DELETE /api/loyal/customers | Clientes: buscar, registrar, corregir (loyal:stamp) y eliminar (loyal:data) |
| POST /api/loyal/stamps, /stamps/redeem | Sellar y canjear, por código o por cliente |
| GET /api/loyal/inactive, /summary | Inactivos y KPIs (loyal:campaign) |
| GET/POST /api/loyal/campaigns, GET /campaigns/:id, POST /campaigns/:id/sent/:customerId | Campañas solo con opt-in |
| GET /api/loyal/requests, POST /requests/:id/reject | Pedidos de eliminación (loyal:data) |
| /api/public/loyal/card/:code (GET, PATCH), /consent, /erasure | Tarjeta del cliente, sin login |
| GET /api/dashboard | Resumen general: junta lo que publica cada módulo activo, según el rol |
| PATCH /api/settings | Módulos (solo demo) y reglas del comercio (config:write) |
| GET /api/health, /api/health/deep | Monitoreo |

## 9. Datos y cálculos
- Unidad base: `g`, `ml`, `u`.
- Cantidad bruta = cantidad neta / rendimiento.
- Costo del plato = suma de (cantidad bruta × costo unitario).
- Food cost % = costo / precio de venta × 100. Margen % = 100 − food cost %.
- Stock teórico = último conteo + compras − consumo por ventas − mermas.
- El consumo usa la cantidad bruta (neta / rendimiento). Los despostes se registran y valorizan pero no descuentan stock: el rendimiento ya los descuenta en el consumo.
- Desvío = conteo − stock teórico, contra el conteo anterior del mismo insumo y sucursal. Es faltante o sobrante si supera `varianceTolerancePercent`.
- Historial de precios inmutable.
- Importación: archivo → normalización → validación → vista previa → confirmación → evento.
- El mismo archivo no se puede confirmar dos veces.
- Adaptadores de Fudo, Maxirest y Bistrosoft: bajo demanda.
- Loyal: un sello por visita (con `stampCooldownMinutes` de espera entre sellos de la misma tarjeta). Al llegar a `stampsPerReward` se suma un premio y el contador vuelve a 0, sobrante incluido.
- Inactivo = sin sellos ni canjes hace más de `inactiveDays` días. Reactivado = sello o canje de un cliente inactivo; la meta `monthlyReactivationGoal` se mide por mes calendario (hora de Argentina).
- Supresión de datos: pedido con plazo de 5 días hábiles (sin feriados); rectificación inmediata (ADR 0005).

## 10. Diseño
- Tokens en `client/src/index.css`.
- Sidebar oscura, fondo claro, Inter, números tabulares, tarjetas de 12 px.
- Tablero: selector de sucursal y turno, pestañas de módulos, hasta 4 KPIs, grilla 65/35.
- Los colores de estado no cambian con la marca.
- Textos en `es-AR.js`, con overrides por `terminology`.

## 11. Fases

### Fase 0 · Fundaciones
- [x] Estructura, tokens, esquema v1, plantillas
- [x] CI (lint, tests, build) y ESLint
- [x] Staging / deploy de prueba (API en Render Free + frontend en Vercel Hobby, cuentas personales, solo datos ficticios; documentado en ADR 0004)
- [x] Texto de los ADRs 0001 a 0004 (el 0004 queda "Propuesto" hasta que el equipo decida el hosting definitivo)
- [x] Íconos PWA

Lista cuando: CI en verde y deploy de prueba funcionando (`/api/health` responde). El hosting definitivo (Hetzner/dominio propio) sigue dependiendo del ADR 0004.

### Fase 1 · Núcleo (en este orden)
- [x] `configSchemas.js`: usar `.prefault({})` en `pos`, `localeFormat`, `columnMappings`, `rules` y sus tres bloques, y `limits`; agregar `segment`
- [x] `db.js`, `tenantContext.js`, `tenantPlugin.js`, `registerPlugins.js`
- [x] Modelos del núcleo y tests de aislamiento
- [x] `configEngine.js` y `create-tenant.js` (plantilla y clonado)
- [x] Auth, `tenantScope`, RBAC, rutas public y auth
- [x] `moduleRegistry`, manifiestos, `requireModule`, `eventBus`
- [x] `genericCsv.js`, rutas import y catalog
- [x] Cliente: `api.js`, contexto, hooks, login, layout, `modules.registry.js`

Lista cuando: un tenant se crea en menos de 15 min, está aislado y sus módulos se activan solo con configuración.

### Fase 2 · GastroMargin
- [x] Costo por plato y estados
- [x] Historial de precios, simulador, alertas, KPIs

Lista cuando: una carta se carga en ≤ 3 h y los costos difieren ≤ ±1 % de una planilla de control.

### Fase 3 · GastroFlow
- [x] Conteos, stock teórico, desvíos
- [x] Mermas y despostes, depósitos, reportes en pesos

Lista cuando: detecta un desvío en datos de prueba sin tener Margin activo.

### Fase 4 · GastroLoyal
- [x] Tarjeta QR, canje, inactivos
- [x] Campañas con opt-in, registro de consentimientos y baja
- [x] Rectificación y supresión en ≤ 5 días hábiles (Ley 25.326)

Lista cuando: funciona en celular y la supresión está probada.

### Fase 5 · Demo y producción
- [x] `seed-demo.js`, `demoReset.js`, guion por segmento
- [ ] Producción, backups cifrados externos con restauración probada, monitoreo (en el repo: workflows de backup y restore, `/api/health/deep`, CORS con comodín; falta activarlos en el hosting definitivo, ADR 0004 y 0006)
- [x] Guía de onboarding y facturación manual

Lista cuando: las 7 combinaciones de módulos funcionan (`server/tests/demo.test.js`).

### Fase 6 · Venta y primeros clientes
- [ ] Visitas, mensajes, demos y onboarding

Lista cuando: 3 clientes pagos, onboarding ≤ 6,5 h y 0 forks.

### Fase 7 · Escala
- [ ] SuperAdmin, cobro automático, comparativos entre locales
- [ ] Observabilidad, alta disponibilidad, base dedicada, API, white-label

Lista cuando: 25+ locales por servidor con p95 < 300 ms.

## 13. Riesgos

| Riesgo | Mitigación |
|---|---|
| Fuga entre clientes | Fail-closed y tests |
| Código por cliente | Configuración → adaptador → flag |
| Planillas distintas o unidades mezcladas | Mapeo, normalización, vista previa |
| Construir sin validar con comercios | Mostrar avances a alguno de confianza |
| Conocimiento en una persona | Pair programming y rotación |
| Servidor único | Docker y backups externos |
| Atlas gratuito (512 MB) | Alerta al 70 % |
| Cron duplicado | JobLock |

## 14. Indicadores
Alta < 15 min · onboarding ≤ 6,5 h (≤ 4 h al escalar) · 0 código por cliente · una sola versión ·
cobertura de `server/core` ≥ 80 % · disponibilidad ≥ 99,5 % · margen bruto > 90 % ·
infraestructura < USD 0,35–0,40 por local con 20 locales y < USD 0,30 con 25+.

## 15. Decisiones pendientes
- Hosting y plan B (ADR 0004): verificar stock del Hetzner CX23 y condiciones de Vercel para uso comercial.
- Food cost sobre precio con o sin IVA.
- Precio de la suscripción.
- Corregir en el estudio el ahorro de Loyal ($288.000 es venta, no comisión ahorrada).

## 16. Dominios y hosting
- Página de la empresa: linkincode.com
- Clientes: {tenantId}.linkincode.com.ar
- Demo: demogastro.linkincode.com.ar
- API: api.linkincode.com.ar
- Un solo proyecto de frontend para todos los clientes.
- tenantId: minúsculas, números y guiones. Reservados: www, api, admin.
- El cliente toma el tenant del subdominio y lo envía en `X-Tenant-Slug`.
- El servidor exige que coincida con el tenant del JWT; el header solo no da acceso.
- En local se usa `VITE_TENANT_SLUG`.
- CORS: se restringe con `CORS_ORIGIN` (admite comodín de subdominio); en producción no puede quedar vacío.
- Pendiente de decisión en equipo (ADR 0004): hosting del frontend y plan de Vercel,
  antes de publicar la demo.