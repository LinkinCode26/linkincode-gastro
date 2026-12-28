# ADR 0004 · Hosting y plan B

- Estado: Propuesto (pendiente de decisión del equipo)
- Fecha: 2026-12-14
- Referencias: ROADMAP §13, §14, §15 y §16

## Contexto
Hay que publicar la demo y los primeros clientes con costo de infraestructura bajo (meta: menos de USD 0,35–0,40 por local con 20 locales y menos de USD 0,30 con 25+). El equipo es de 4 personas y hay un servidor único, así que hacen falta Docker y backups externos.

Dominios definidos en el ROADMAP §16:
- Página de la empresa: `linkincode.com`
- Clientes: `{tenantId}.linkincode.com.ar`
- Demo: `demogastro.linkincode.com.ar`
- API: `api.linkincode.com.ar`

Un solo proyecto de frontend sirve a todos los clientes: toma el tenant del subdominio y lo envía en `X-Tenant-Slug`.

## Propuesta inicial
- Frontend: Vercel, un solo proyecto.
- API: Hetzner CX23 con Docker.
- Base de datos: MongoDB Atlas gratuito (512 MB), con alerta al 70 % de uso.
- Backups cifrados en un destino externo, con restauración probada.

## Por verificar antes de decidir
- Stock disponible del Hetzner CX23 en la región elegida.
- Presupuesto de Vercel Pro: el plan Hobby solo permite uso personal no comercial (revisado en diciembre de 2026).
- Que el proveedor del frontend soporte subdominios comodín (`*.linkincode.com.ar`).
- Dominio y TLS de staging.

## Plan B (a completar por el equipo)
- Servir el build estático del frontend desde el mismo servidor con Docker, detrás de un proxy inverso.
- Evaluar otro proveedor de hosting estático si Vercel no cumple las condiciones comerciales.
- Si Atlas gratuito se queda corto, pasar a un clúster pago o a MongoDB en el servidor con backups externos.

## Staging
`.github/workflows/deploy-staging.yml` construye la imagen de `server/Dockerfile`, la publica en GHCR y la levanta por SSH en el servidor de staging. Necesita los secrets `STAGING_HOST`, `STAGING_USER`, `STAGING_SSH_KEY` y `GHCR_PULL_TOKEN`, y un `/opt/gastro/.env` en el servidor. El frontend de staging depende de esta decisión.

## Fase de prueba (cuentas personales)
Mientras no se decida el hosting definitivo, el proyecto corre en cuentas personales de Gabriel con planes gratuitos (GitHub, Atlas Free, Render Free, Vercel Hobby) y solo con datos ficticios. Antes de mostrar la demo a comercios reales o cargar datos de clientes, todo se migra a cuentas de Linkincode.

## Decisión
Pendiente. Este ADR pasa a "Aceptado" cuando el equipo confirme las verificaciones de arriba y elija proveedor, antes de publicar la demo.

## Consecuencias a resolver al decidir
- Configurar `CORS_ORIGIN` con los orígenes del cliente (el código ya lo soporta; vacío deja la API abierta).
- Definir el costo mensual real contra la meta por local.
