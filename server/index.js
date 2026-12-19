// Servidor Express HTTP + Cron Jobs de alertas de margen e inactividad
import './core/registerPlugins.js' // siempre el primer import (ADR 0001)
import 'dotenv/config'
import app from './app.js'
import { connectDB } from './config/db.js'
import { assertAuthConfig } from './middlewares/auth.js'
import { scheduleJobs } from './core/moduleRegistry.js'

const PORT = process.env.PORT || 4000

async function start() {
  assertAuthConfig()
  if (process.env.NODE_ENV === 'production' && !process.env.CORS_ORIGIN) {
    console.warn('CORS_ORIGIN vacío en producción: cualquier sitio puede llamar a la API (ADR 0004)')
  }  
  // /api/health responde aunque la base falle: el deploy de prueba no depende de Mongo.
  app.listen(PORT, () => console.log(`API en http://localhost:${PORT}`))
  if (process.env.MONGODB_URI) {
    await connectDB()
    console.log('MongoDB conectado')
    if (!process.env.DISABLE_JOBS) scheduleJobs()
  } else {
    console.warn('MONGODB_URI no definida: la API corre sin base de datos')
  }
}

start().catch((err) => {
  console.error('No se pudo iniciar:', err.message)
  process.exit(1)
})
