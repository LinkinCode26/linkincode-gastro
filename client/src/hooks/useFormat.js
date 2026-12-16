// Hook: formateo de montos, porcentajes y cantidades según el locale y la moneda del tenant
import { useMemo } from 'react'
import { useTenantConfig } from './useTenantConfig.js'

/** Reemplaza {clave} por su valor: fill('Meta: {n} %', { n: 65 }). */
export const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')

/** Cómo se carga cada unidad base: g → kg, ml → l (las cantidades se guardan siempre en la base). */
export const INPUT_UNITS = {
  g: { label: 'kg', factor: 1000 },
  ml: { label: 'l', factor: 1000 },
  u: { label: 'u', factor: 1 }
}

export const toBaseQuantity = (value, baseUnit) =>
  Math.round(Number(value) * (INPUT_UNITS[baseUnit]?.factor ?? 1) * 1000) / 1000

const DASH = '—'

export function useFormat() {
  const { config } = useTenantConfig()
  const { locale, currency } = config
  return useMemo(() => {
    const money0 = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0
    })
    const money2 = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
    const dec1 = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 })
    const signed = (n, suffix) =>
      n == null ? DASH : `${n > 0 ? '+' : n < 0 ? '−' : ''}${dec1.format(Math.abs(n))}${suffix}`

    // Stock en unidad base (g, ml, u): se muestra en kg / l a partir de 1000.
    const stockText = (n, unit) => {
      if (n == null) return DASH
      const big = Math.abs(n) >= 1000
      if (unit === 'g' && big) return `${plain.format(n / 1000)} kg`
      if (unit === 'ml' && big) return `${plain.format(n / 1000)} l`
      return `${plain.format(n)} ${unit ?? ''}`.trim()
    }

    return {
      money: (n) => (n == null ? DASH : money0.format(n)),
      moneyFine: (n) => (n == null ? DASH : money2.format(n)),
      num: (n) => plain.format(n),
      pct: (n) => (n == null ? DASH : `${dec1.format(n)} %`),
      signedPct: (n) => signed(n, ' %'),
      signedPts: (n) => signed(n, ' pts'),
      qty: (n, unit) => `${plain.format(n)} ${unit ?? ''}`.trim(),
      stock: stockText,
      signedStock: (n, unit) =>
        n == null ? DASH : `${n > 0 ? '+' : n < 0 ? '−' : ''}${stockText(Math.abs(n), unit)}`,      
      // Los costos se guardan por unidad base (g, ml, u): se muestran por kg / l / u.
      unitCost: (cost, baseUnit) =>
        baseUnit === 'g'
          ? `${money2.format(cost * 1000)} / kg`
          : baseUnit === 'ml'
            ? `${money2.format(cost * 1000)} / l`
            : `${money2.format(cost)} / u`
    }
  }, [locale, currency])
}