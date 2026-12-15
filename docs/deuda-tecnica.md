# Deuda técnica

- [ ] Tests: base por archivo en Vitest para habilitar `fileParallelism` (hoy `false` por `api.test.js` que limpia la base). Impacto: los tests corren en serie; no bloquea, pero ralentiza a medida que se suman archivos.