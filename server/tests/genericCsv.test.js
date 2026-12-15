import { describe, expect, it } from 'vitest'
import {
  hashContent,
  normalizeRows,
  normalizeUnit,
  parseCsv,
  parseDate,
  parseNumber,
  resolveColumns
} from '../importers/genericCsv.js'
import { manifests, validateManifests } from '../core/moduleRegistry.js'
import { ROLE_PERMISSIONS, hasPermission } from '../core/permissions.js'

const AR = { decimalSeparator: ',', thousandsSeparator: '.' }

describe('genericCsv', () => {
  it('parseNumber respeta el formato argentino', () => {
    expect(parseNumber('$ 12.500,50', AR)).toBe(12500.5)
    expect(parseNumber('1.234', AR)).toBe(1234)
    expect(parseNumber('-3,5', AR)).toBe(-3.5)
    expect(parseNumber('12.5', { decimalSeparator: '.', thousandsSeparator: ',' })).toBe(12.5)
    expect(parseNumber('abc', AR)).toBeNaN()
    expect(parseNumber('', AR)).toBeNaN()
  })

  it('parseDate: día primero, ISO, y rechaza fechas imposibles', () => {
    expect(parseDate('01/12/2026').toISOString()).toBe('2026-12-01T03:00:00.000Z')
    expect(parseDate('2026-12-01 21:30').toISOString()).toBe('2026-12-02T00:30:00.000Z')
    expect(parseDate('31/02/2026')).toBeNull()
    expect(parseDate('hoy')).toBeNull()
  })

  it('normalizeUnit pasa todo a unidad base', () => {
    expect(normalizeUnit('Kg')).toEqual({ unit: 'g', factor: 1000 })
    expect(normalizeUnit('lts.')).toEqual({ unit: 'ml', factor: 1000 })
    expect(normalizeUnit('Un')).toEqual({ unit: 'u', factor: 1 })
    expect(normalizeUnit('caja')).toBeNull()
  })

  it('resolveColumns usa alias o el mapeo del tenant', () => {
    const headers = ['Fecha', 'Artículo', 'Cant.', 'Precio Unit', 'Importe']
    const auto = resolveColumns('purchases', headers)
    expect(auto.columns.ingredient).toBe('Artículo')
    expect(auto.missing).toEqual([])
    const mapped = resolveColumns('purchases', ['dia', 'cosa', 'n'], {
      date: 'dia',
      ingredient: 'cosa',
      quantity: 'n'
    })
    expect(mapped.missing).toEqual([])
    expect(resolveColumns('sales', ['x']).missing).toEqual(['date', 'item', 'quantity'])
  })

  it('normalizeRows convierte compras a unidad base y reporta errores por fila', () => {
    const csv =
      'fecha;insumo;cantidad;unidad;total\n01/12/2026;Harina;2;kg;3.000\n02/12/2026;Sal;1;caja;100\nmala;Aceite;1;l;900\n03/12/2026;Leche;0;l;10'
    const { headers, rows } = parseCsv(csv)
    const { columns } = resolveColumns('purchases', headers)
    const { valid, errors } = normalizeRows('purchases', rows, columns, AR)
    expect(valid).toHaveLength(1)
    expect(valid[0]).toMatchObject({
      name: 'Harina',
      baseUnit: 'g',
      quantity: 2000,
      unitCost: 1.5,
      total: 3000
    })
    expect(errors.map((e) => [e.row, e.field])).toEqual([
      [3, 'unit'],
      [4, 'date'],
      [5, 'quantity']
    ])
  })

  it('hashContent ignora BOM y saltos de línea', () => {
    expect(hashContent('\uFEFFa\r\nb')).toBe(hashContent('a\nb'))
    expect(hashContent('a')).not.toBe(hashContent('b'))
  })
})

describe('módulos y permisos', () => {
  it('los manifiestos son válidos y sus permisos existen en la matriz', () => {
    expect(() => validateManifests(manifests)).not.toThrow()
    expect(() => validateManifests([manifests[0], manifests[0]])).toThrow(/duplicado/)
  })

  it('la matriz de roles respeta el ROADMAP §7', () => {
    expect(hasPermission('cashier', 'loyal:stamp')).toBe(true)
    expect(hasPermission('cashier', 'catalog:read')).toBe(false)
    expect(hasPermission('chef', 'margin:write')).toBe(false)
    expect(hasPermission('stockManager', 'import:write')).toBe(true)
    expect(hasPermission('superadmin', 'users:manage')).toBe(true)
    expect(ROLE_PERMISSIONS.owner).toContain('config:write')
  })
})
