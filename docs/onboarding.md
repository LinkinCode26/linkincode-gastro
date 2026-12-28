# Guía de onboarding de un cliente

Meta: onboarding en 6,5 h o menos (4 h al escalar), sin tocar código. Todo se hace con configuración y estos scripts, desde `server/` y con `MONGODB_URI` apuntando a la base de producción.

| # | Paso | Tiempo |
|---|---|---|
| 1 | Relevamiento | 30 min |
| 2 | Alta del comercio | 15 min |
| 3 | Configurar la caja | 30 min |
| 4 | Usuarios | 15 min |
| 5 | Carga de la carta (compras, recetas, ventas) | 3 h |
| 6 | Primer conteo (Flow) o tarjetas (Loyal) | 45 min |
| 7 | Capacitación | 45 min |
| 8 | Cierre y entrega | 30 min |

## 1. Relevamiento
Anotar: nombre comercial y `tenantId` (minúsculas, números y guiones; no puede ser `www`, `api` ni `admin`), sucursales y turnos, módulos contratados, color y logo, quién usa cada rol (dueño, chef, depósito, cajero), qué caja usa y si exporta CSV de compras, recetas y ventas (separador decimal y codificación), y los textos que el comerciante usa distinto (por ejemplo "merma" por otra palabra).

## 2. Alta
```bash
node scripts/create-tenant.js --id parrilla-ejemplo --name "Parrilla Ejemplo" \
  --template gama-alta --owner-email dueno@ejemplo.com --color "#1668E3" \
  --branch centro:Centro:Mañana,Noche
```
Plantillas: `gama-intermedia` (Margin), `gama-alta` (Margin + Flow), `cafeteria-delivery` (Loyal). Anotar la contraseña inicial del dueño que imprime el script y entregarla en mano.
Para un cliente real no clonar un tenant de demo: quedaría con `plan: demo`.

## 3. Configurar la caja y las reglas
Los cambios se hacen con un parche JSON, que se valida antes de guardar (`--dry-run` para probar):
```bash
node scripts/update-tenant.js --id parrilla-ejemplo --file cambios.json
```
```json
{
  "pos": {
    "localeFormat": { "decimalSeparator": ",", "thousandsSeparator": ".", "encoding": "windows-1252" },
    "columnMappings": { "purchases": { "ingredient": "Artículo", "unitCost": "Precio" } }
  },
  "rules": { "margin": { "targetMargin": 68 } },
  "terminology": { "merma": "Desperdicio" }
}
```
Los arrays (por ejemplo `branches`) se reemplazan enteros. La API toma el cambio en menos de un minuto. Para activar o apagar un módulo: `--patch '{"modules":{"flow":true}}'`.

## 4. Usuarios
```bash
node scripts/create-user.js --tenant parrilla-ejemplo --email chef@ejemplo.com --name "Ana" --role chef
node scripts/create-user.js --tenant parrilla-ejemplo --email caja@ejemplo.com --role cashier --pin 4821 --branch centro
```
Roles: `owner`, `chef`, `stockManager`, `cashier`. Sin `--branch` ve todas las sucursales. Si se olvidan la clave: agregar `--reset`.
Cada usuario cambia su contraseña con el ícono de llave de la barra superior (el PIN se cambia con `--reset --pin`). Baja de un usuario: `--deactivate`.

## 5. Carga de datos
**Antes de producción:** ensayar con los mismos archivos en local o staging. Una importación confirmada no se puede deshacer.

En la app, con el dueño: **Cargar planilla**, en este orden:
1. **Compras**: crean los insumos con su costo.
2. **Recetas**: los insumos tienen que existir.
3. **Ventas**: se cruzan con los platos por código o nombre.

Revisar la vista previa antes de confirmar. El mismo archivo no se puede importar dos veces. Control: comparar el costo de 5 platos con la planilla del cliente; la diferencia tiene que ser de ±1 % o menos. Si no cierra, casi siempre es una unidad mal cargada o un rendimiento.

- **Separador decimal:** tiene que coincidir con el archivo. Con la configuración argentina, `12500.5` se lee como `125005` sin avisar.
- **Rendimiento:** se carga por insumo en *Historial de insumos*. Si las cantidades de las recetas ya son brutas, queda en 100 %.

## 6. Módulos
- **Flow:** cargar el primer conteo con el depósito (es la base de todo) y explicar que los desvíos se ven desde el segundo.
- **Loyal:** revisar con el comerciante el texto de consentimiento (`loyal.consentText`) y la leyenda de privacidad. Cada cliente tiene su propio QR (*Link de la tarjeta*). Registrar 3 clientes de prueba con el cajero y eliminarlos con el dueño antes de entregar.

## 7. Capacitación (45 min)
Cada rol hace lo suyo: cajero (sellar y canjear), depósito (conteo y merma), dueño (resumen, alertas, simulador). Dejar el celular del dueño con la app agregada a la pantalla de inicio.

## 8. Cierre
- [ ] Ingresa cada usuario con su clave.
- [ ] Costos de 5 platos verificados contra su planilla.
- [ ] Alertas y KPIs del resumen con datos reales.
- [ ] Contacto de soporte entregado.
- [ ] El dueño cambió su contraseña inicial.
- [ ] Clientes de prueba eliminados (Loyal).
- [ ] Alta anotada en la planilla de facturación (ver `docs/facturacion.md`).

## Después del alta
A los 7 y a los 30 días: preguntar si están cargando compras y ventas. Revisar con `node scripts/billing-report.js` el último ingreso de cada comercio.