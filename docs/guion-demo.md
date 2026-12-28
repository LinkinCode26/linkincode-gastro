# Guion de demo por segmento

La demo corre sobre datos ficticios que se reinician solos todas las noches (04:00). Nada de lo que se toque queda.

## Antes de la visita (10 min)
1. Si la demo se usó hoy, reiniciarla: `node scripts/seed-demo.js --reset` (desde `server/`).
2. Abrir la demo del segmento en el celular y en la compu. Probar el ingreso.
3. Tener a mano una planilla CSV de ejemplo (el botón "Descargar modelo" de "Cargar planilla" la genera).
4. Todos los usuarios de demo tienen la contraseña `demo1234` y el PIN `1234`.

| Segmento | Tenant | Módulos | Dueño | Cajero |
|---|---|---|---|---|
| Gama intermedia | `demo-gama-intermedia` | Margin | `dueno@demo-gama-intermedia.test` | No aplica (sin Loyal) |
| Gama alta | `demo-gama-alta` | Margin + Flow | `dueno@demo-gama-alta.test` | No aplica (sin Loyal) |
| Cafetería / delivery | `demo-cafeteria-delivery` | Loyal | `dueno@demo-cafeteria-delivery.test` | `caja@demo-cafeteria-delivery.test` (PIN) |
| Todo junto | `demogastro` | los tres | `dueno@demogastro.test` | `caja@demogastro.test` (PIN) |

La demo vive en `demogastro.linkincode.com.ar`. Los otros tenants se abren con su propio subdominio (`{tenant}.linkincode.com.ar`).

## Gama intermedia: "sepa cuánto gana en cada plato" (10 min, Margin)
1. **Resumen.** Cuánto se va en insumos y el margen promedio. "Esto lo ve todos los días sin armar planillas."
2. **Costo de cada plato.** Abrir *Bife de chorizo con papas*: desglose por insumo, rendimiento y peso de cada uno en el costo. Mostrar el gráfico de cómo cambió el costo.
3. **Alertas.** El bife subió 18 % en los últimos días y el plato ya está en *Revisar costos*. También subieron el aceite (12 %) y el tomate (25 %).
4. **Simulador.** "¿Qué pasa si el bife sube 10 % más?" Mostrar qué platos quedan bajo la meta.
5. **Cargar planilla.** Descargar el modelo, subir un CSV con una fila mal y mostrar la vista previa con los errores. "Si hay un error no se rompe nada: ve qué corregir."
- **Cierre:** pedirle una planilla real de compras. Con eso se arma su carta en una tarde.

## Gama alta: "y además que no se le pierda mercadería" (15 min, Margin + Flow)
Hacer los pasos de Margin (5 min, saltear el simulador si no hay tiempo) y seguir con Flow, entrando con `deposito@...`:
1. **Stock y mermas.** "Debería haber / Hay": el último conteo muestra faltantes de carne y aceite valorizados en pesos y un sobrante de cebolla.
2. **Lo que más se pierde** y el **día con mucha merma** (más de 2 kg).
3. **Cargar un conteo** desde el celular: elegir tres insumos, escribir cantidades en kg y guardar.
4. **Registrar una merma** y un recorte de carne. Explicar que los recortes ya están en el costo del plato y no descuentan stock.
5. Cambiar de sucursal (Centro / Norte) en la barra superior.
- **Cierre:** "el primer conteo es la base; desde el segundo ya se ven los desvíos".

## Cafetería / delivery: "que los clientes vuelvan" (10 min, Loyal)
Entrar con `caja@...` y PIN.
1. **Mostrador.** Buscar un cliente por nombre, sellar, y volver a sellar: avisa que ya se cargó un sello hace pocos minutos (evita el doble escaneo).
2. **Cliente nuevo.** Registrar uno con teléfono y marcar el consentimiento para novedades.
3. **Tarjeta del cliente.** Desde "Link de la tarjeta" abrir `/tarjeta/{código}` en el celular: sellos, QR, baja de novedades, corrección de datos y pedido de eliminación de datos.
4. Entrar como dueño: **Clientes que no vuelven** (12), **Novedades** (campaña ya armada, solo con quienes aceptaron, con link de baja) y **Pedidos de datos** (uno abierto, plazo de 5 días hábiles).
5. En el resumen: reactivados del mes contra la meta.
- **Cierre:** los mensajes los manda el dueño desde su WhatsApp o su correo; la app arma el texto y marca lo enviado.

## Demo completa (15 min)
Resumen general → Costo de cada plato → Stock y mermas → Clientes y sellos. Una sola pantalla de inicio con lo más importante de cada módulo.

## Qué no prometer
- Adaptadores de Fudo, Maxirest y Bistrosoft: se hacen bajo demanda. Hoy se importa CSV.
- Envío automático de WhatsApp o correo: hoy lo envía el dueño con un click.
- Precio de la suscripción: no dar números hasta que se defina (ROADMAP §15).

## Cierre de la visita
1. Qué módulos le interesaron.
2. Qué caja usa y si puede exportar compras, recetas y ventas a CSV.
3. Próximo paso: relevamiento y carga de datos (servicio aparte) y suscripción mensual. Ver `docs/onboarding.md`.