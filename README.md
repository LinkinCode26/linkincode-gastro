# LinkinCode Gastro

Un solo programa base. Cada cliente es una configuración.

## Levantar el entorno local
1. `docker compose up -d`        (MongoDB local)
2. `cp server/.env.example server/.env`
3. `npm run install:all`
4. `npm run dev`                 (API en :4000, cliente en :5173)
