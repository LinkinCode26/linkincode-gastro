# Facturación manual

Hasta que exista el cobro automático (Fase 7), se factura a mano una vez por mes. Los precios y las condiciones de abajo son una propuesta: los define el equipo (ROADMAP §15).

## Cada mes (día 1)
1. Sacar el reporte de comercios activos, sin demos (desde `server/`):
   ```bash
   node scripts/billing-report.js > facturacion-2026-12.csv
   ```
   Abre directo en Excel. Trae módulos activos, sucursales, usuarios activos, clientes con tarjeta, último ingreso y fecha de alta.
2. Armar el importe de cada comercio en la planilla de facturación con la tabla de precios vigente.
3. Emitir la factura electrónica desde el portal de ARCA y enviarla por correo.
4. Anotar en la planilla: número de factura, importe, fecha de envío y fecha de cobro.

## Qué se cobra
- **Alta y onboarding:** servicio facturable aparte, una sola vez (relevamiento, configuración y carga de datos).
- **Suscripción mensual:** por comercio, según módulos y sucursales.

## Altas, bajas y cambios
- **Alta a mitad de mes:** pendiente de definir si se prorratea.
- **Cambio de módulos:** `node scripts/update-tenant.js --id ... --patch '{"modules":{...}}'` y anotarlo en la planilla con la fecha.
- **Baja:** `node scripts/update-tenant.js --id ... --deactivate`. Nadie puede ingresar y los datos quedan. Pendiente de definir cuánto tiempo se guardan antes de borrarlos.
- **Falta de pago:** propuesta: aviso el día 5 y suspensión (`--deactivate`) el día 15; se reactiva con `--activate`.
- **Suspensión y datos personales:** `--deactivate` también apaga las tarjetas públicas. Antes de suspender a un comercio con Loyal, definir quién atiende los pedidos de sus clientes (Ley 25.326).

## Pendientes de decisión
- Precio de la suscripción y si los precios son con o sin IVA.
- Prorrateo de altas y bajas.
- Cuánto tiempo se conservan los datos de un comercio dado de baja.
