# ADR 0006 · Backups y monitoreo

- Estado: Propuesto (junto con el ADR 0004)
- Fecha: 2026-12-18
- Referencias: ROADMAP §13, §14 y Fase 5; ADR 0004

## Contexto
Atlas gratuito no incluye backups y el servidor es único. Un backup que nunca se restauró no sirve, y en la fase de prueba no hay presupuesto para servicios pagos.

## Decisión
- Backup diario con GitHub Actions: `mongodump`, cifrado con `age` y subida a un bucket S3-compatible externo. Nadie sin la clave privada puede leerlo.
- Prueba de restauración mensual y automática en un MongoDB descartable, con verificación de configuraciones, usuarios y antigüedad del backup.
- La clave privada vive offline con dos personas; el workflow de restauración la lee de un environment propio de GitHub.
- Monitoreo externo (monitor de uptime) sobre `/api/health/deep`, que verifica también la base.
- Los datos de demo se reinician cada noche y el reinicio solo toca tenants con plan `demo` e id que empiece con `demo`.

## Consecuencias
- Pérdida máxima de datos: un día. Si hace falta menos, se pasa a un clúster pago con backup continuo.
- Si GitHub o el bucket fallan, el aviso llega por el correo de Actions; falta una alerta por otro canal.
- La clave privada como secret de GitHub es un riesgo aceptado para poder automatizar la restauración.
- Cuando el servidor propio esté listo, los mismos comandos pasan a un cron del servidor.

## Alternativas consideradas
- Backups sin cifrar: descartada, contienen datos personales de Loyal (Ley 25.326).
- Atlas pago con backup continuo: se reserva para cuando haya ingresos que lo justifiquen.
- Backup solo en el mismo servidor: descartada, no sirve si el servidor se pierde.
