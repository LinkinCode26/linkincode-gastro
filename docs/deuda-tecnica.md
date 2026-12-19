# Deuda técnica

- [ ] Tests: base por archivo en Vitest para habilitar `fileParallelism` (hoy `false` por `api.test.js` que limpia la base). Impacto: los tests corren en serie; no bloquea, pero ralentiza a medida que se suman archivos.
- [ ] Flow: los conteos y las mermas solo se agregan (no hay anulación ni edición). Un error de carga se corrige con un conteo nuevo; falta definir un flujo de anulación con motivo y registro en AuditLog.
- [ ] Flow: el stock teórico es por sucursal. Los depósitos son solo una etiqueta: no hay transferencias ni stock por depósito.
- [ ] Flow: compras y ventas del CSV traen solo el día; un movimiento del mismo día anterior a la hora del conteo se asume incluido en el conteo.
- [ ] Loyal: no hay envío automático de campañas (WhatsApp Business API o proveedor de correo). Hoy el dueño envía cada mensaje con un link `wa.me` o `mailto`.
- [ ] Loyal: el escaneo de QR usa `BarcodeDetector`, que no existe en Safari. Ahí se escribe el código o se busca por nombre o teléfono; evaluar una librería de escaneo.
- [ ] Loyal: el plazo de 5 días hábiles no conoce feriados (es más corto que el legal, nunca más largo).
- [ ] Loyal: los pedidos de corrección o eliminación recibidos por otros canales (mail, teléfono) no quedan registrados con su fecha de llegada; el dueño elimina o corrige directo desde el mostrador.
- [ ] Loyal: falta el derecho de acceso (exportar los datos de un cliente, art. 14).
- [ ] Loyal: los destinatarios de una campaña van dentro del documento (tope de 2000); si hace falta más, pasarlos a su propia colección.
- [ ] `branchFrom` está repetido en `routes/flow.js` y `routes/loyal.js`: extraerlo a `server/core`. Lo mismo con `useDebounced`, que sigue duplicado en `MarginHome.jsx`.
- [ ] Resumen general: la tendencia del food cost lee todo el historial de precios (`PriceSnapshot`) del tenant; si crece mucho, traer solo la ventana de 6 meses más el último precio previo de cada insumo.
- [ ] Resumen general: la tendencia promedia los platos que ya tienen todos sus precios en cada fecha, así que los primeros puntos pueden salir de menos platos que el último.
- [ ] Resumen general: Loyal publica números de todo el comercio (no por sucursal ni turno); Flow sí es por sucursal.
- [ ] Demo: los usuarios de demo usan una contraseña fija y pública (`demo1234`); solo es seguro porque los tenants `demo*` tienen datos ficticios.
- [ ] Backups: la clave privada de age vive como secret del environment `backup-restore`; evaluar una prueba manual trimestral con la copia offline.
- [ ] `limits.users` y `limits.branches` no se aplican (`create-user.js` solo avisa). Usuarios y config se cambian solo por scripts hasta el SuperAdmin (Fase 7).