# Deuda técnica

- [ ] Tests: base por archivo en Vitest para habilitar `fileParallelism` (hoy `false` por `api.test.js` que limpia la base). Impacto: los tests corren en serie; no bloquea, pero ralentiza a medida que se suman archivos.
- [ ] Flow: los conteos y las mermas solo se agregan (no hay anulación ni edición). Un error de carga se corrige con un conteo nuevo; falta definir un flujo de anulación con motivo y registro en AuditLog.
- [ ] Flow: el stock teórico es por sucursal. Los depósitos son solo una etiqueta: no hay transferencias ni stock por depósito.
- [ ] Flow: compras y ventas del CSV traen solo el día; un movimiento del mismo día anterior a la hora del conteo se asume incluido en el conteo.