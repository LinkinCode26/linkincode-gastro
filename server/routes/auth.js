// Endpoints /api/auth
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import User from '../models/User.js'
import AuditLog from '../models/AuditLog.js'
import { permissionsFor } from '../core/permissions.js'
import { protect, signToken } from '../middlewares/auth.js'
import { tenantFromHeader, tenantScope } from '../middlewares/tenantScope.js'

const router = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false
})

const loginSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(1).optional(),
    pin: z
      .string()
      .regex(/^\d{4,8}$/)
      .optional()
  })
  .refine((d) => d.password || d.pin, 'Falta la contraseña o el PIN')

// Se compara contra un hash falso cuando el usuario no existe: mismo tiempo de respuesta.
const DUMMY_HASH = bcrypt.hashSync('no-existe', 10)

const publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
  branchIds: u.branchIds
})

router.post('/login', loginLimiter, tenantFromHeader, async (req, res) => {
  const { email, password, pin } = loginSchema.parse(req.body)
  const user = await User.findOne({ email, active: true }).select('+passwordHash +pinHash')
  const hash = (pin ? user?.pinHash : user?.passwordHash) || DUMMY_HASH
  const ok = await bcrypt.compare(pin ?? password, hash)
  if (!user || !ok) {
    return res.status(401).json({ code: 'BAD_CREDENTIALS', message: 'Correo o clave incorrectos' })
  }
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } })
  await AuditLog.create({
    userId: user._id,
    action: 'auth.login',
    entity: 'User',
    entityId: String(user._id)
  })
  res.json({
    token: signToken(user),
    user: publicUser(user),
    permissions: permissionsFor(user.role)
  })
})

router.get('/me', protect, tenantScope, async (req, res) => {
  const user = await User.findOne({ _id: req.auth.userId, active: true })
  if (!user)
    return res
      .status(401)
      .json({ code: 'BAD_TOKEN', message: 'La sesión venció, ingresá de nuevo' })
  res.json({
    user: publicUser(user),
    permissions: permissionsFor(user.role),
    config: req.tenant.config
  })
})

// Cambio de la contraseña propia. Responde 400 y no 401: con 401 el cliente cierra la sesión.
const passwordBody = z.object({ current: z.string().min(1), password: z.string().min(8).max(72) })

router.post('/password', loginLimiter, protect, tenantScope, async (req, res) => {
  if (req.tenant.config.plan === 'demo') {
    return res.status(403).json({ code: 'DEMO', message: 'En la demo no se puede cambiar la contraseña' })
  }
  const { current, password } = passwordBody.parse(req.body)
  const user = await User.findOne({ _id: req.auth.userId, active: true }).select('+passwordHash')
  if (!user?.passwordHash || !(await bcrypt.compare(current, user.passwordHash))) {
    return res.status(400).json({ code: 'BAD_PASSWORD', message: 'La contraseña actual no es correcta' })
  }
  user.passwordHash = await bcrypt.hash(password, 10)
  await user.save()
  const entityId = String(user._id)
  await AuditLog.create({ userId: user._id, action: 'auth.password', entity: 'User', entityId })
  res.json({ ok: true })
})

export default router
