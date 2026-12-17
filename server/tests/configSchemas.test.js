import { describe, it, expect } from 'vitest'
import {
  marginSettingsSchema,
  flowSettingsSchema,
  loyalSettingsSchema
} from '../core/configSchemas.js'

describe('configSchemas: defaults', () => {
  it('margin completa la meta y las bandas de estado', () => {
    const cfg = marginSettingsSchema.parse({})
    expect(cfg.targetMargin).toBe(65)
    expect(cfg.statusBands.map((b) => b.upTo)).toEqual([35, 42, 48, 100])
  })

  it('flow y loyal completan sus valores por defecto', () => {
    expect(flowSettingsSchema.parse({}).wasteAlertKg).toBe(2)
    expect(loyalSettingsSchema.parse({})).toEqual({
      inactiveDays: 45,
      stampsPerReward: 10,
      monthlyReactivationGoal: 40,
      stampCooldownMinutes: 15
    })
  })
})
