// Esquema de configuración v1 (Zod). Es el contrato de "cada cliente es una configuración".
import { z } from 'zod'

export const RESERVED_TENANT_IDS = ['www', 'api', 'admin']

// tenantId = slug de acceso (subdominio): minúsculas, números y guiones.
export const tenantIdSchema = z
  .string()
  .min(2)
  .max(40)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Solo minúsculas, números y guiones')
  .refine((v) => !RESERVED_TENANT_IDS.includes(v), 'Slug reservado')

export const statusBand = z.object({
  upTo: z.number().min(0).max(100),
  status: z.enum(['healthy', 'tight', 'review', 'critical'])
})

export const marginSettingsSchema = z.object({
  targetMargin: z.number().min(0).max(100).default(65),
  statusBands: z
    .array(statusBand)
    .default([
      { upTo: 35, status: 'healthy' },
      { upTo: 42, status: 'tight' },
      { upTo: 48, status: 'review' },
      { upTo: 100, status: 'critical' }
    ]),
  priceAlertPercent: z.number().min(0).default(10),
  priceAlertDays: z.number().int().min(1).default(30)
})

export const flowSettingsSchema = z.object({
  wasteAlertKg: z.number().min(0).default(2),
  // Diferencia tolerada entre lo que debería haber y lo contado (en %)
  varianceTolerancePercent: z.number().min(0).default(5),
  // Depósitos o zonas de stock: etiquetan conteos y mermas
  warehouses: z.array(z.string().min(1)).default(['Depósito'])
})

export const loyalSettingsSchema = z.object({
  inactiveDays: z.number().int().min(1).default(45),
  stampsPerReward: z.number().int().min(1).default(10),
  monthlyReactivationGoal: z.number().int().min(0).default(40),
  // Minutos entre un sello y el siguiente de la misma tarjeta (evita el doble escaneo; 0 = sin espera)
  stampCooldownMinutes: z.number().int().min(0).default(15)
})

export const tenantConfigSchema = z.object({
  tenantId: tenantIdSchema,
  segment: z.string().min(1).default('custom'),
  plan: z.enum(['demo', 'pro']).default('pro'),
  locale: z.string().default('es-AR'),
  currency: z.string().default('ARS'),
  branding: z.object({
    name: z.string().min(1),
    logo: z.string().optional(),
    primaryColor: z.string().default('#1668E3')
  }),
  modules: z.object({
    margin: z.boolean().default(false),
    flow: z.boolean().default(false),
    loyal: z.boolean().default(false)
  }),
  branches: z.array(
    z.object({ id: z.string(), name: z.string(), shifts: z.array(z.string()).default([]) })
  ),
  pos: z
    .object({
      adapter: z.enum(['generic-csv', 'fudo', 'maxirest', 'bistrosoft']).default('generic-csv'),
      mappingVersion: z.string().default('v1'),
      localeFormat: z
        .object({
          decimalSeparator: z.enum([',', '.']).default(','),
          thousandsSeparator: z.enum(['.', ',', '']).default('.'),
          encoding: z.enum(['utf-8', 'windows-1252']).default('utf-8')
        })
        .prefault({}),
      columnMappings: z
        .object({
          purchases: z.record(z.string(), z.string()).default({}),
          sales: z.record(z.string(), z.string()).default({}),
          recipes: z.record(z.string(), z.string()).default({})
        })
        .prefault({})
    })
    .prefault({}),
  rules: z
    .object({
      margin: marginSettingsSchema.prefault({}),
      flow: flowSettingsSchema.prefault({}),
      loyal: loyalSettingsSchema.prefault({})
    })
    .prefault({}),
  terminology: z.record(z.string(), z.string()).default({}),
  limits: z
    .object({ branches: z.number().int().default(1), users: z.number().int().default(5) })
    .prefault({})
})

/** @typedef {z.infer<typeof tenantConfigSchema>} TenantConfig */
