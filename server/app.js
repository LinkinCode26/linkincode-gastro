// Aplicación Express (sin arrancar el servidor, para poder testearla)
import './core/registerPlugins.js' // siempre el primer import (ADR 0001)
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import { ZodError } from 'zod'
import { protect } from './middlewares/auth.js'
import { tenantScope } from './middlewares/tenantScope.js'
import { mountModules } from './core/moduleRegistry.js'
import publicRoutes from './routes/public.js'
import authRoutes from './routes/auth.js'
import catalogRoutes from './routes/catalog.js'
import importRoutes from './routes/import.js'
import publicLoyalRoutes from './routes/publicLoyal.js'
import dashboardRoutes from './routes/dashboard.js'
import mongoose from 'mongoose'
import { originMatcher } from './core/originMatcher.js'
import settingsRoutes from './routes/settings.js'

const app = express()
app.set('trust proxy', 1) // detrás del proxy de Render/Hetzner: IP real para el rate limit
const originAllowed = originMatcher(process.env.CORS_ORIGIN)
app.use(cors({ origin: (origin, done) => done(null, !origin || originAllowed(origin)) }))
// La importación manda el CSV en JSON: límite más alto solo para esa ruta (va antes del parser general).
app.use('/api/import', express.json({ limit: '5mb' }))
app.use(express.json())
app.use(
  '/api',
  rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false })
)

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.get('/api/health/deep', async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) throw new Error('db')
    await mongoose.connection.db.admin().ping()
    res.json({ ok: true, db: 'up', uptimeSeconds: Math.round(process.uptime()) })
  } catch {
    res.status(503).json({ ok: false, db: 'down' })
  }
})
app.use('/api/public/loyal', publicLoyalRoutes)
app.use('/api/public', publicRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/catalog', protect, tenantScope, catalogRoutes)
app.use('/api/import', protect, tenantScope, importRoutes)
app.use('/api/dashboard', protect, tenantScope, dashboardRoutes)
app.use('/api/settings', protect, tenantScope, settingsRoutes)
mountModules(app) // /api/margin, /api/flow, /api/loyal (requireModule por tenant)

app.use('/api', (_req, res) =>
  res.status(404).json({ code: 'NOT_FOUND', message: 'Ruta no encontrada' })
)

app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res
      .status(400)
      .json({ code: 'VALIDATION', message: 'Datos inválidos', issues: err.issues })
  }
  if (err.status && err.status < 500)
    return res.status(err.status).json({ code: 'ERROR', message: err.message })
  console.error(err)
  res.status(500).json({ code: 'INTERNAL', message: 'Error interno' })
})

export default app
