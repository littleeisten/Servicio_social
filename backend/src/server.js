import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { pool } from './db.js'
import publico from './routes/publico.js'
import auth from './routes/auth.js'
import asesores from './routes/asesores.js'
import solicitudes from './routes/solicitudes.js'
import admins from './routes/admins.js'
import informes from './routes/informes.js'

const app = express()
if (!process.env.JWT_SECRET) {
  throw new Error('Falta JWT_SECRET en las variables de entorno')
}
if (!process.env.GOOGLE_CLIENT_ID) {
  console.warn('Aviso: falta GOOGLE_CLIENT_ID; el botón de Google no funcionará (correo y contraseña sí).')
}
const PORT = process.env.PORT || 3000
// CORS_ORIGIN admite varias URLs separadas por comas (p. ej. dominio de Vercel y localhost)
const origenes = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean)
app.use(cors({ origin: origenes }))
// Render/Vercel van detrás de un proxy: así req.ip es la IP real del visitante
app.set('trust proxy', 1)
app.use(express.json())

app.get('/api/salud', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT COUNT(*) FROM asesor')
    res.json({ ok: true, asesores: Number(rows[0].count) })
  } catch (err) {
    console.error(err)
    res.status(500).json({ ok: false, error: 'Error del servidor' })
  }
})

app.use('/api', publico)
app.use('/api/auth', auth)
app.use('/api', asesores)
app.use('/api', solicitudes)
app.use('/api', admins)
app.use('/api', informes)

app.use((err, req, res, next) => {
  console.error(err)
  const status = err.status || 500
  res.status(status).json({ error: status < 500 ? err.message : 'Error del servidor' })
})

app.listen(PORT, () => console.log(`API en http://localhost:${PORT}`))