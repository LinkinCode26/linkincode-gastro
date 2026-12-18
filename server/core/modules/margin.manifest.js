// Manifiesto del módulo margin
import { runMarginAlerts } from '../../jobs/marginAlerts.js'
import { getDashboard } from '../../services/margin.service.js'
import marginRoutes from '../../routes/margin.js'
import { marginSettingsSchema } from '../configSchemas.js'

export default {
  id: 'margin',
  basePath: '/api/margin',
  routes: marginRoutes,
  permissions: ['margin:read', 'margin:write', 'margin:simulate'],
  jobs: [{ name: 'margin-alerts', cron: '0 7 * * *', handler: runMarginAlerts }],
  settingsSchema: marginSettingsSchema,
  dashboard: { permission: 'margin:read', handler: ({ config }) => getDashboard(config.rules.margin) }
}