// Cron: clientes inactivos y pedidos de supresión vencidos.
// Deja un resumen en AuditLog (igual que marginAlerts); el tablero lee los números en vivo.
import AuditLog from '../models/AuditLog.js'
import { getAlerts } from '../services/loyal.service.js'

export async function runInactivityAlerts({ config }) {
  const alerts = await getAlerts(config.rules.loyal)
  if (!alerts.inactive && !alerts.overdueRequests) return
  await AuditLog.create({ action: 'loyal.alerts', entity: 'Loyal', meta: alerts })
}