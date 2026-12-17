# ADR 0005 · Datos personales en GastroLoyal

- Estado: Aceptado
- Fecha: 2026-12-16
- Referencias: ROADMAP §6 y Fase 4; Ley 25.326

## Contexto
Loyal es el único módulo que guarda datos de personas (nombre, teléfono, correo) y los usa para enviar mensajes. Hay que poder probar que el cliente aceptó, darlo de baja sin vueltas y atender sus pedidos de corrección y eliminación en 5 días hábiles.

## Decisión
- Se pide lo mínimo: nombre; teléfono o correo son opcionales. Sin contacto no hay novedades.
- Consentimiento: por defecto desactivado. Cada alta y cada baja queda en `Customer.consentLog` (fecha, origen `counter` | `card` | `staff`, versión del texto y usuario). Si cambia `loyal.consentText` en es-AR.js se sube `CONSENT_VERSION`. Lo ideal es que el cliente lo acepte él mismo desde su tarjeta; el alta en mostrador deja constancia del cajero.
- Baja: cada mensaje lleva el link a la tarjeta, donde el cliente se da de baja solo. Las campañas arman la lista con consentimiento vigente y la vuelven a validar al abrir el detalle: quien se dio de baja sale como excluido y sin datos.
- Rectificación: inmediata. El cliente edita sus datos en su tarjeta o el mostrador los corrige; queda en AuditLog (solo los nombres de los campos).
- Supresión: el cliente la pide desde su tarjeta y se crea un `ErasureRequest` con `dueAt` a 5 días hábiles (no se descuentan feriados: el plazo sale más corto, nunca más largo). El dueño la atiende con "Eliminar datos": se borra el `Customer` completo, se lo saca de las campañas y se cierra el pedido sin el texto que escribió el cliente. También puede rechazarlo con motivo.
- `StampEvent` y `AuditLog` no guardan datos personales. Tras la supresión conservan el `customerId`, que ya no se puede ligar a nadie. Siguen siendo de solo agregado.
- La tarjeta es un secreto por posesión: el código de 10 caracteres (31^10 combinaciones) es la única credencial de `/api/public/loyal`, que tiene rate limit propio. El tenant sale del header `X-Tenant-Slug` y un código de un comercio no abre nada en otro.
- Las campañas no envían: el dueño manda cada mensaje con un link de WhatsApp o correo y la app lo marca como enviado.

## Consecuencias
- La supresión es un borrado real, pero depende de que el dueño atienda el pedido: el tablero marca los vencidos y el cron diario deja el resumen en AuditLog.
- Un proveedor de envío (WhatsApp Business o correo) queda para más adelante.

## Pendiente fuera del código
- Revisión legal de los textos de es-AR.js (consentimiento y leyenda de la Agencia de Acceso a la Información Pública) y de si corresponde inscribir la base en el Registro Nacional de Bases de Datos Personales.

## Alternativas consideradas
- Anonimizar al cliente en lugar de borrarlo: descartada, quedan datos que la persona pidió eliminar.
- Borrar los eventos de sellos de ese cliente: descartada, rompe el historial y los KPIs sin sumar protección, porque ya no tienen datos personales.
- Que el dueño cargue el consentimiento por el cliente: se permite en el mostrador, pero deja constancia del origen.