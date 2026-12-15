import { describe, expect, it } from 'vitest'
import { tenantConfigSchema } from '../core/configSchemas.js'
import { buildTenantConfig, deepMerge, loadTemplate } from '../core/configEngine.js'

const minimal = {
  tenantId: 'parrilla-ejemplo',
  branding: { name: 'Parrilla Ejemplo' },
  modules: {},
  branches: [{ id: 'centro', name: 'Centro' }]
}

describe('configSchemas v1', () => {
  it('completa los defaults anidados (prefault) y el segmento', () => {
    const c = tenantConfigSchema.parse(minimal)
    expect(c.segment).toBe('custom')
    expect(c.pos.localeFormat).toEqual({
      decimalSeparator: ',',
      thousandsSeparator: '.',
      encoding: 'utf-8'
    })
    expect(c.pos.columnMappings).toEqual({ purchases: {}, sales: {}, recipes: {} })
    expect(c.rules.margin.targetMargin).toBe(65)
    expect(c.rules.loyal.inactiveDays).toBe(45)
    expect(c.limits).toEqual({ branches: 1, users: 5 })
    expect(c.branches[0].shifts).toEqual([])
  })

  it('rechaza slugs inválidos o reservados', () => {
    for (const bad of ['Parrilla', 'a b', 'www', 'api', 'admin', '-x', 'x-', 'a']) {
      expect(() => tenantConfigSchema.parse({ ...minimal, tenantId: bad }), bad).toThrow()
    }
  })
})

describe('configEngine', () => {
  it('deepMerge combina objetos y reemplaza arrays', () => {
    expect(deepMerge({ a: { b: 1, c: 2 }, l: [1, 2] }, { a: { b: 9 }, l: [3] })).toEqual({
      a: { b: 9, c: 2 },
      l: [3]
    })
  })

  it('las 3 plantillas producen una config válida', async () => {
    for (const t of ['gama-intermedia', 'gama-alta', 'cafeteria-delivery']) {
      const c = buildTenantConfig(await loadTemplate(t), { ...minimal, modules: undefined })
      expect(c.segment).toBe(t)
    }
    const alta = buildTenantConfig(await loadTemplate('gama-alta'), minimal)
    expect(alta.modules).toEqual({ margin: true, flow: true, loyal: false })
  })

  it('una plantilla inexistente da un error claro', async () => {
    await expect(loadTemplate('nope')).rejects.toThrow(/No existe la plantilla/)
  })
})
