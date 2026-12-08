import { Router } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { OAuth2Client } from 'google-auth-library'
import { pool } from '../db.js'
import { requiereAdmin } from '../middleware/auth.js'

const router = Router()
const google = new OAuth2Client()

const firmar = (admin) =>
  jwt.sign({ id: admin.id_admin, correo: admin.correo }, process.env.JWT_SECRET, { expiresIn: '8h' })

// Freno contra adivinar contraseñas: 5 intentos fallidos por IP cada 15 minutos
const VENTANA_MS = 15 * 60 * 1000
const MAX_FALLOS = 5
const fallos = new Map() // ip -> { n, desde }
function bloqueado(ip) {
  const f = fallos.get(ip)
  if (!f) return false
  if (Date.now() - f.desde > VENTANA_MS) {
    fallos.delete(ip)
    return false
  }
  return f.n >= MAX_FALLOS
}
function registrarFallo(ip) {
  const f = fallos.get(ip)
  if (!f || Date.now() - f.desde > VENTANA_MS) fallos.set(ip, { n: 1, desde: Date.now() })
  else f.n++
}

// Inicio de sesión con correo y contraseña (administradores que tienen contraseña)
router.post('/login', async (req, res) => {
  const correo = String(req.body?.correo ?? '').trim()
  const password = String(req.body?.password ?? '')
  if (!correo || !password) {
    return res.status(400).json({ error: 'Ingresa correo y contraseña.' })
  }
  if (bloqueado(req.ip)) {
    return res.status(429).json({ error: 'Demasiados intentos fallidos. Espera 15 minutos.' })
  }

  const { rows } = await pool.query(
    `SELECT id_admin, correo, nombre, password_hash FROM administrador
      WHERE lower(correo) = lower($1) AND activo`,
    [correo]
  )
  const admin = rows[0]
  const coincide = admin?.password_hash ? await bcrypt.compare(password, admin.password_hash) : false
  if (!coincide) {
    registrarFallo(req.ip)
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' })
  }

  fallos.delete(req.ip)
  await pool.query('UPDATE administrador SET ultimo_acceso = now() WHERE id_admin = $1', [admin.id_admin])
  res.json({ token: firmar(admin), admin: { id: admin.id_admin, correo: admin.correo, nombre: admin.nombre } })
})

// Inicio de sesión con Google: el frontend manda el "credential" (ID token) que da el botón.
// Solo entran los correos registrados en la tabla administrador.
router.post('/google', async (req, res) => {
  const credential = req.body?.credential
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(500).json({ error: 'Falta configurar GOOGLE_CLIENT_ID en el servidor.' })
  }
  if (typeof credential !== 'string' || !credential) {
    return res.status(400).json({ error: 'Falta la credencial de Google.' })
  }

  let datos
  try {
    const ticket = await google.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    })
    datos = ticket.getPayload()
  } catch {
    return res.status(401).json({ error: 'No se pudo verificar tu cuenta de Google. Inténtalo de nuevo.' })
  }

  if (!datos?.email || !datos.email_verified) {
    return res.status(401).json({ error: 'Tu cuenta de Google no tiene un correo verificado.' })
  }

  const { rows } = await pool.query(
    `UPDATE administrador
        SET ultimo_acceso = now(),
            nombre = COALESCE(nombre, $2)
      WHERE lower(correo) = lower($1) AND activo
      RETURNING id_admin, correo, nombre`,
    [datos.email, datos.name ?? null]
  )
  const admin = rows[0]
  if (!admin) {
    return res.status(403).json({ error: `El correo ${datos.email} no está autorizado como administrador.` })
  }

  res.json({ token: firmar(admin), admin: { id: admin.id_admin, correo: admin.correo, nombre: admin.nombre } })
})

// Datos del administrador con sesión (sirve para validar el token al abrir la página)
router.get('/yo', requiereAdmin, (req, res) => {
  res.json(req.admin)
})

export default router
