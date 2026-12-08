import { Router } from 'express'
import { pool } from '../db.js'
import { requiereAdmin } from '../middleware/auth.js'

const router = Router()
const RE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Lista de administradores
router.get('/admins', requiereAdmin, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id_admin AS id, correo, nombre, creado_en AS "creadoEn", ultimo_acceso AS "ultimoAcceso"
       FROM administrador WHERE activo ORDER BY creado_en`
  )
  res.json(rows)
})

// Autorizar un correo nuevo (la persona entra después con "Entrar con Google")
router.post('/admins', requiereAdmin, async (req, res) => {
  const correo = String(req.body?.correo ?? '').trim().toLowerCase()
  const nombre = String(req.body?.nombre ?? '').trim() || null
  if (!RE_CORREO.test(correo) || correo.length > 150) {
    return res.status(400).json({ error: 'Escribe un correo válido.' })
  }
  if (nombre && nombre.length > 150) {
    return res.status(400).json({ error: 'El nombre es demasiado largo.' })
  }

  // Si el correo fue administrador antes, se reactiva (conserva su historial)
  const { rows } = await pool.query(
    `INSERT INTO administrador (correo, nombre) VALUES ($1, $2)
     ON CONFLICT (correo) DO UPDATE
        SET activo = true, nombre = COALESCE(EXCLUDED.nombre, administrador.nombre)
      WHERE NOT administrador.activo
     RETURNING id_admin`,
    [correo, nombre]
  )
  if (!rows[0]) return res.status(409).json({ error: 'Ese correo ya es administrador.' })
  res.status(201).json({ ok: true })
})

// Quitar un administrador (no a uno mismo ni al último).
// Se desactiva en vez de borrarse para conservar quién aprobó cada solicitud.
router.delete('/admins/:id', requiereAdmin, async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Id inválido.' })
  if (id === req.admin.id) {
    return res.status(400).json({ error: 'No puedes quitarte a ti mismo. Pide a otro administrador que lo haga.' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Bloquear la tabla evita que dos admins se borren mutuamente al mismo tiempo
    await client.query('LOCK TABLE administrador IN SHARE ROW EXCLUSIVE MODE')
    const { rows } = await client.query('SELECT count(*)::int AS n FROM administrador WHERE activo')
    if (rows[0].n <= 1) {
      await client.query('ROLLBACK')
      return res.status(400).json({ error: 'Debe quedar al menos un administrador.' })
    }
    const del = await client.query('UPDATE administrador SET activo = false WHERE id_admin = $1 AND activo', [id])
    await client.query('COMMIT')
    if (del.rowCount === 0) return res.status(404).json({ error: 'Ese administrador no existe.' })
    res.json({ ok: true })
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
})

export default router
