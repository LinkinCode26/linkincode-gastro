// Servidor Express HTTP + Cron Jobs de alertas de margen e inactividad
import 'dotenv/config'
import express from 'express'
import cors from 'cors'

const app = express()
const origins = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean)
app.use(cors({ origin: origins.length ? origins : true }))
app.use(express.json())

app.get('/api/health', (_req, res) => res.json({ ok: true }))

const PORT = process.env.PORT || 4000
app.listen(PORT, () => console.log(`API en http://localhost:${PORT}`))
