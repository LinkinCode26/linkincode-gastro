# LinkinCode Gastro

Plataforma web para comercios gastronómicos: costos por plato, control de stock y fidelización de clientes.

> **Principio rector:** un solo programa base. Cada cliente es una configuración, nunca un fork.

## Qué hace

| Módulo | Para qué sirve | Funciones principales |
|---|---|---|
| **GastroMargin** | Saber cuánto se gana en cada plato | Costo por plato, historial de precios, simulador de subas, alertas |
| **GastroFlow** | Que no se pierda mercadería | Conteos, stock teórico, desvíos, mermas y despostes |
| **GastroLoyal** | Que los clientes vuelvan | Tarjeta de sellos con QR, canjes, clientes inactivos, campañas |

Cada comercio activa los módulos que contrata. Apagar un módulo no borra sus datos.

## Conceptos clave

- **Tenant:** un comercio cliente. Su `tenantId` es también su subdominio (`{tenantId}.linkincode.com.ar`).
- **Núcleo:** lo que comparten los módulos (usuarios, insumos, recetas, compras, ventas, precios, importador).
- **Sucursal y turno:** se definen en la configuración del tenant.
- **Roles:**

| Rol | Usa |
|---|---|
| `owner` (dueño o gerente) | Todo, incluidos los ajustes |
| `chef` | Costos, simulador, stock y mermas |
| `stockManager` (depósito) | Stock, mermas e importación |
| `cashier` (mostrador) | Sellar y canjear |

## Tecnología

- **Cliente:** React 19, Vite, Tailwind CSS 4, React Router, Axios
- **Servidor:** Node 22, Express 5, Mongoose 9, Zod, JWT, node-cron
- **Base de datos:** MongoDB
- **Calidad:** Vitest, ESLint, Prettier, GitHub Actions

## Levantar el proyecto en local

Necesitás Git, Node 22 y Docker.

```bash
# 1. Dependencias
npm run install:all

# 2. Variables de entorno
cp server/.env.example server/.env
cp client/.env.example client/.env
#    En client/.env poné: VITE_TENANT_SLUG=demogastro

# 3. Base de datos
docker compose up -d

# 4. Datos de demo
cd server && node scripts/seed-demo.js && cd ..

# 5. API (:4000) y cliente (:5173)
npm run dev
```

Abrí http://localhost:5173. Usuarios de demo (contraseña `demo1234`, PIN `1234`):

`dueno@demogastro.test` · `chef@demogastro.test` · `deposito@demogastro.test` · `caja@demogastro.test`

Para probar otro comercio, cambiá `VITE_TENANT_SLUG` y reiniciá el cliente.

## Variables de entorno

| Archivo | Variable | Uso |
|---|---|---|
| `server/.env` | `MONGODB_URI` | Conexión a la base |
| | `JWT_SECRET` | Firma de sesiones (largo y aleatorio en producción) |
| | `JWT_EXPIRES_IN` | Duración de la sesión (por defecto `8h`) |
| | `CORS_ORIGIN` | Orígenes permitidos; vacío = abierto (solo desarrollo) |
| | `DISABLE_JOBS` | Cualquier valor desactiva las tareas programadas |
| | `PORT` | Puerto de la API (por defecto `4000`) |
| `client/.env` | `VITE_TENANT_SLUG` | Solo local o deploy de un comercio. **Vacío en producción** |
| | `VITE_API_URL` | Vacío en local. En producción termina en `/api` |

Nunca subas archivos `.env` al repositorio.

## Estructura

```text
client/src/
  modules/            Pantallas de margin, flow y loyal
  modules.registry.js Rutas y menú por módulo
  components/         Componentes compartidos
  context/            Sesión y configuración del comercio
  texts/es-AR.js      Todos los textos visibles
  views/              Inicio, importación, ajustes y tarjeta pública
server/
  core/               Multi-tenant, configuración, permisos, módulos
  core/modules/       Un manifiesto por módulo
  routes/             Endpoints HTTP
  services/           Lógica de negocio
  models/             Esquemas de MongoDB
  importers/          Lectura de CSV
  jobs/               Tareas programadas
  scripts/            Altas, cambios, demo y reportes
  tests/              Pruebas
docs/                 Decisiones, guías y roadmap
.github/workflows/    CI, staging, backup y restauración
```

`CashierView`, `ChefView`, `OwnerView`, `StockManagerView`, `SuperAdminView` y `config/cloudinary.js`
son marcadores vacíos.

## Cómo funciona una petición

```text
JWT (protect) → tenant (tenantScope) → módulo activo (requireModule)
→ permiso (requirePermission) → servicio → MongoDB (tenantPlugin)
```

## Reglas de negocio básicas

- Las cantidades se guardan en unidad base: `g`, `ml`, `u`.
- Costo del plato = Σ (cantidad neta / rendimiento) × costo unitario.
- Margen % = 100 − (costo / precio de venta × 100).
- Stock teórico = último conteo + compras − consumo por ventas − mermas.
- Los despostes se valorizan, pero no descuentan stock (ya están en el rendimiento).

## Reglas para desarrollar

1. **Aislamiento entre comercios.** Todo modelo recibe `tenantId` automáticamente. Sin tenant en el
   contexto, la consulta falla. En scripts y jobs usá `runWithTenant`. `bypassTenantScope` se usa
   solo en tareas de sistema.
2. **No usar** `$lookup`, `$unionWith`, `$out`, `$merge` ni `estimatedDocumentCount`: están bloqueados.
3. **Un módulo no importa código de otro.** Lo común va al núcleo.
4. **Nada a medida por cliente.** Orden: configuración → adaptador → funcionalidad con feature flag.
   Si nada aplica, primero un ADR.
5. **Textos** en `es-AR.js`, en lenguaje simple para el comerciante.
6. **Modelo nuevo:** índices que empiecen por `tenantId` y agregarlo a `DEMO_MODELS`.
7. **Módulo nuevo:** manifiesto, `moduleRegistry.js`, `configSchemas.js`, `permissions.js`,
   `modules.registry.js` y textos. Revisar también el inicio, los ajustes y el reporte de facturación.
8. Todo entra por PR con una aprobación. Los cambios en `server/core` los revisa el líder.

## Pruebas y calidad

```bash
npm run lint
npm test          # requiere MongoDB (docker compose up -d)
npm run build
```

- Sin MongoDB, las pruebas de integración se saltean en local: un resultado verde no alcanza.
- Las pruebas **borran los datos** de la base `MONGODB_URI_TEST`. Nunca apuntarla a una base real.

## Scripts de operación (desde `server/`)

| Script | Uso |
|---|---|
| `create-tenant.js` | Alta de un comercio |
| `update-tenant.js` | Cambiar configuración, activar o dar de baja |
| `create-user.js` | Alta, cambio de clave o baja de usuario |
| `seed-demo.js` | Crear o reiniciar las demos |
| `billing-report.js` | Reporte mensual para facturar |
| `verify-restore.js` | Verificar un backup restaurado |

## Tareas programadas (hora de Argentina)

04:00 reinicio de demos · 07:00 alertas de margen · 09:00 alertas de clientes inactivos.
Requieren que la API esté siempre encendida.

## Estado actual

Núcleo y los tres módulos implementados. Falta activar el entorno de producción
(hosting, backups y monitoreo). Por ahora se importa solo CSV y los envíos de campañas son manuales.
Ver [deuda técnica](docs/deuda-tecnica.md).

## Documentación

| Documento | Contenido |
|---|---|
| [Roadmap](docs/ROADMAP.md) | Producto, fases y decisiones pendientes |
| [ADRs](docs/adr/) | Decisiones de arquitectura |
| [Onboarding](docs/onboarding.md) | Alta de un cliente |
| [Producción](docs/produccion.md) | Deploy, backups y monitoreo |
| [Facturación](docs/facturacion.md) | Cobro mensual |
| [Guion de demo](docs/guion-demo.md) | Presentación comercial |
| [Diseño](docs/diseno/) | Referencias visuales |