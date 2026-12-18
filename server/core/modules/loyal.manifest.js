// Manifiesto del módulo loyal
import { runInactivityAlerts } from '../../jobs/inactivityAlerts.js'
import loyalRoutes from '../../routes/loyal.js'
import { getSummary } from '../../services/loyal.service.js'
import { loyalSettingsSchema } from '../configSchemas.js'

export default {
  id: 'loyal',
  basePath: '/api/loyal',
  routes: loyalRoutes,
  permissions: ['loyal:stamp', 'loyal:campaign', 'loyal:data'],
  jobs: [{ name: 'inactivity-alerts', cron: '0 9 * * *', handler: runInactivityAlerts }],
  settingsSchema: loyalSettingsSchema,
  dashboard: { permission: 'loyal:campaign', handler: ({ config }) => getSummary(config.rules.loyal) }
}
