// Matriz de permisos por rol (ROADMAP §7). SuperAdmin accede a todo.
export const ROLES = ['owner', 'chef', 'stockManager', 'cashier']

export const ROLE_PERMISSIONS = {
  owner: [
    'catalog:read',
    'catalog:write',
    'import:write',
    'margin:read',
    'margin:simulate',
    'margin:write',
    'flow:read',
    'flow:write',
    'loyal:stamp',
    'loyal:campaign',
    'loyal:data',
    'users:manage',
    'config:write'
  ],
  chef: [
    'catalog:read',
    'catalog:write',
    'margin:read',
    'margin:simulate',
    'flow:read',
    'flow:write'
  ],
  stockManager: ['catalog:read', 'import:write', 'flow:read', 'flow:write'],
  cashier: ['loyal:stamp']
}

export const ALL_PERMISSIONS = [...new Set(Object.values(ROLE_PERMISSIONS).flat())]

export function permissionsFor(role) {
  if (role === 'superadmin') return ALL_PERMISSIONS
  return ROLE_PERMISSIONS[role] ?? []
}

export const hasPermission = (role, permission) => permissionsFor(role).includes(permission)
