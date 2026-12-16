// Cron: alertas de margen bajo la meta y subas de precio de insumos.
// Calcula las alertas del tenant y deja un resumen en AuditLog.
import AuditLog from '../models/AuditLog.js'
import { buildAlerts } from '../services/margin.service.js'

export async function runMarginAlerts({ config }) {
  const alerts = await buildAlerts(config.rules.margin)
  if (!alerts.belowTargetTotal && !alerts.priceIncreases.length) return
  await AuditLog.create({
    action: 'margin.alerts',
    entity: 'Margin',
    meta: {
      belowTarget: alerts.belowTargetTotal,
      priceIncreases: alerts.priceIncreases.length,
      worst: alerts.belowTarget
        .slice(0, 5)
        .map((d) => ({ id: d.id, name: d.name, margin: d.margin }))
    }
  })
}