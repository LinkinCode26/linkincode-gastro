# ADR 0002 · Contrato de módulo

- Estado: Aceptado
- Fecha: 2026-12-14
- Referencias: ROADMAP §3, §4 y §8

## Contexto
El producto se vende por módulos (Margin, Flow, Loyal) y cualquier combinación tiene que funcionar. Si los módulos se conocen entre sí, activar o apagar uno rompe a los otros.

## Decisión
Hay un núcleo compartido y módulos que se enchufan mediante un manifiesto.

| Parte | Contiene |
|---|---|
| Núcleo | Usuarios, insumos, recetas, compras, ventas, costos unitarios, historial de precios, unidades, importador |
| Margin | Costo por plato, márgenes, simulador, alertas |
| Flow | Conteos, stock teórico, desvíos, mermas |
| Loyal | Clientes, sellos, inactivos, campañas |

Cada módulo exporta un manifiesto en `server/core/modules/<id>.manifest.js`:

```js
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

Reglas:
- Un módulo no importa código de otro. Se comunican por eventos (`eventBus`, que preserva `tenantContext`).
- Las rutas de todos los módulos se montan al iniciar. El middleware `requireModule(id)` responde 403 según el tenant de cada petición.
- Cada job se programa una sola vez y recorre solo los tenants con el módulo activo, cada uno en su contexto. `JobLock` evita ejecuciones duplicadas.
- El cliente carga cada módulo con `React.lazy` desde `client/src/modules.registry.js`.
- Apagar un módulo no borra sus datos.

## Consecuencias
- Agregar un módulo es agregar un manifiesto y registrarlo, sin tocar a los demás.
- Se prueban las 7 combinaciones posibles de módulos antes de salir a producción (Fase 5).
- Lo que dos módulos necesitan en común sube al núcleo, no se importa entre ellos.

## Alternativas consideradas
- Montar rutas solo de los módulos activos al iniciar: descartada porque la activación es por tenant y no por proceso.
- Un despliegue o rama por combinación de módulos: descartada, rompe el principio de un solo programa base.
