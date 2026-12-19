import { describe, expect, it } from 'vitest'
import { originMatcher } from '../core/originMatcher.js'

describe('originMatcher', () => {
  it('sin configurar acepta todo (desarrollo)', () => {
    expect(originMatcher('')('https://cualquiera.com')).toBe(true)
    expect(originMatcher(undefined)('http://localhost:5173')).toBe(true)
  })

  it('orígenes exactos', () => {
    const ok = originMatcher('https://linkincode.com, http://localhost:5173')
    expect(ok('https://linkincode.com')).toBe(true)
    expect(ok('http://localhost:5173')).toBe(true)
    expect(ok('https://linkincode.com.evil.com')).toBe(false)
    expect(ok('http://linkincode.com')).toBe(false)
  })

  it('comodín de subdominio: un solo nivel y mismo dominio', () => {
    const ok = originMatcher('https://*.linkincode.com.ar')
    expect(ok('https://demogastro.linkincode.com.ar')).toBe(true)
    expect(ok('https://parrilla-ejemplo.linkincode.com.ar')).toBe(true)
    expect(ok('https://linkincode.com.ar')).toBe(false)
    expect(ok('https://a.b.linkincode.com.ar')).toBe(false)
    expect(ok('https://demogastro.linkincode.com.ar.evil.com')).toBe(false)
    expect(ok('https://evil.com/.linkincode.com.ar')).toBe(false)
    expect(ok('http://demogastro.linkincode.com.ar')).toBe(false)
  })
})
