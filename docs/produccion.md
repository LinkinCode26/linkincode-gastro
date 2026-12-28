# Producción: salida, backups y monitoreo

El hosting definitivo está pendiente del ADR 0004. Lo de acá no depende de qué proveedor se elija. Las decisiones están en el ADR 0006.

## Variables de entorno de la API
| Variable | Valor en producción |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_SECRET` | secreto largo y aleatorio (distinto en staging y producción) |
| `MONGODB_URI` | Atlas, con usuario propio de la app |
| `CORS_ORIGIN` | `https://*.linkincode.com.ar,https://linkincode.com`. Con el comodín entran todos los subdominios de clientes y la demo; vacío deja la API abierta a cualquier sitio |
| `DISABLE_JOBS` | vacío: tiene que correr el reinicio de la demo y las alertas |

## Variables de entorno del cliente
Se definen antes de compilar (`npm run build`).

| Variable | Valor en producción |
|---|---|
| `VITE_API_URL` | `https://api.linkincode.com.ar/api` (con `/api` al final) |
| `VITE_TENANT_SLUG` | vacío: el comercio sale del subdominio. Con un valor, todos los subdominios abren ese comercio |

## Dominios y despliegue
- DNS y certificado con comodín para `*.linkincode.com.ar`, y `api.linkincode.com.ar` para la API.
- El workflow de staging publica la API en `127.0.0.1:4000`: hace falta un proxy inverso con TLS delante.
- Todavía no hay workflow de producción (solo `deploy-staging.yml`, manual). Definirlo con el ADR 0004.

## Checklist de salida
- [ ] ADR 0004 aceptado y todo migrado de las cuentas personales a las de Linkincode.
- [ ] `CORS_ORIGIN` configurado (al iniciar, la API avisa si falta en producción).
- [ ] `node scripts/seed-demo.js` corrido en la base de producción (crea `demogastro` y los tres tenants de demo).
- [ ] Backup configurado, corrido a mano una vez y restaurado con éxito (ver abajo).
- [ ] Monitoreo activo y con alerta a alguien del equipo.
- [ ] Alerta de Atlas al 70 % de almacenamiento.
- [ ] CI en verde en `main`.

## Backups
Atlas gratuito no tiene backups. El workflow `.github/workflows/backup.yml` corre todos los días a las 03:17 (Argentina): hace `mongodump`, lo cifra con `age` y lo sube a un bucket S3-compatible externo (Cloudflare R2, Backblaze B2, etc.). Cada backup es un archivo `gastro/AAAA/MM/gastro-<fecha>.archive.gz.age`. Pérdida máxima de datos: un día.

### Configuración (una vez)
1. Generar el par de claves: `age-keygen -o gastro-backup.key`. La línea `Public key: age1...` va como secret `BACKUP_AGE_RECIPIENT`. **La clave privada no se pierde**: guardarla offline en dos lugares con dos personas distintas. Sin ella los backups no se pueden abrir.
2. Crear el bucket (con una regla de ciclo de vida que borre a los 45 días) y una credencial.
3. Crear en Atlas un usuario de solo lectura para backups. Atlas gratuito exige abrir el acceso de red a `0.0.0.0/0` para que entren los runners de GitHub: la protección es la contraseña larga y el usuario de solo lectura.
4. En GitHub, environment `backup`: secrets `MONGODB_URI_BACKUP`, `BACKUP_AGE_RECIPIENT`, `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY`, `BACKUP_S3_ENDPOINT`, `BACKUP_BUCKET`. Opcional: variable `BACKUP_S3_PROVIDER` si no es Cloudflare.
5. Correr el workflow a mano (Actions → Backup → Run workflow). Si falla, GitHub avisa por correo.

### Prueba de restauración
El workflow `restore-test.yml` corre el día 1 de cada mes (y a mano): baja el último backup, lo descifra, lo restaura en un MongoDB descartable y corre `server/scripts/verify-restore.js`, que comprueba que cada tenant tenga una config válida y usuarios, y que el backup tenga menos de 36 horas. Usa el environment `backup-restore` con `BACKUP_AGE_IDENTITY` (la clave privada) y las credenciales de lectura del bucket.

### Restaurar a mano (emergencia)
```bash
rclone cat "bk:BUCKET/gastro/2026/12/gastro-20261218T061700Z.archive.gz.age" \
  | age -d -i gastro-backup.key \
  | mongorestore --uri "$MONGODB_URI_NUEVA" --archive --gzip --drop
```
Después: arrancar la API contra la base nueva y entrar con un usuario real. Si la base se restaura con otro nombre, cambiar el nombre en `MONGODB_URI`.

Si el servidor propio reemplaza a GitHub Actions, los mismos comandos van en un cron del servidor.

## Monitoreo
- **API:** `GET /api/health` (el proceso responde) y `GET /api/health/deep` (además hace ping a la base y devuelve 503 si está caída).
- Crear en UptimeRobot, Better Stack o similar, con aviso por correo o WhatsApp al equipo: un monitor a `https://api.linkincode.com.ar/api/health/deep` con la palabra clave `"ok":true`, y otro a `https://demogastro.linkincode.com.ar`.
- Atlas: alertas de almacenamiento (70 %) y de conexiones.
- GitHub Actions: el aviso por correo de un backup o restore fallido es parte del monitoreo.
- Con Render gratuito la API se duerme; sirve para pruebas, no para clientes.

## Demo en producción
La demo se reinicia sola todas las noches a las 04:00. Solo se reinician tenants con plan `demo` e id que empiece con `demo`: nunca se toca un cliente real. Para reiniciarla a mano: `node scripts/seed-demo.js --reset`.

## Si algo falla
| Síntoma | Qué mirar |
|---|---|
| El monitor avisa que la API no responde | Logs del servidor; `docker ps` y reiniciar el contenedor |
| `/api/health/deep` da 503 | Atlas (estado, almacenamiento, acceso de red) y la `MONGODB_URI` |
| Un cliente dice que perdió datos | Restaurar el último backup en una base aparte y comparar; no pisar producción |
| El backup falló | Actions → Backup → el log; casi siempre es la credencial de Atlas o del bucket |
