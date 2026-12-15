// protect: autenticación JWT. El token lleva tenantId, rol y sucursales; es corto a propósito.
import jwt from 'jsonwebtoken'

function secret() {
  const s = process.env.JWT_SECRET
  if (!s) throw new Error('Falta JWT_SECRET')
  return s
}

export const assertAuthConfig = () => secret()

export function signToken(user) {
  return jwt.sign(
    { tenantId: user.tenantId, role: user.role, branchIds: user.branchIds },
    secret(),
    { subject: String(user._id), expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  )
}

export function protect(req, res, next) {
  const header = req.get('Authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ code: 'NO_TOKEN', message: 'Ingresá para continuar' })
  try {
    const p = jwt.verify(token, secret())
    req.auth = { userId: p.sub, tenantId: p.tenantId, role: p.role, branchIds: p.branchIds ?? [] }
    next()
  } catch {
    res.status(401).json({ code: 'BAD_TOKEN', message: 'La sesión venció, ingresá de nuevo' })
  }
}
