// Manifiesto del módulo flow
import flowRoutes from '../../routes/flow.js'
import { getDashboard } from '../../services/flow.service.js'
import { flowSettingsSchema } from '../configSchemas.js'

export default {
  id: 'flow',
  basePath: '/api/flow',
  routes: flowRoutes,
  permissions: ['flow:read', 'flow:write'],
  jobs: [],
  settingsSchema: flowSettingsSchema,
  dashboard: {
    permission: 'flow:read',
    handler: ({ config, branchId }) => getDashboard(config.rules.flow, { branchId })
  }
}