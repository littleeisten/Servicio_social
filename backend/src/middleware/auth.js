import jwt from 'jsonwebtoken'
import { pool } from '../db.js'

// Exige un token válido Y que el administrador siga existiendo:
// si quitan a alguien de la lista, pierde el acceso de inmediato.
export async function requiereAdmin(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) {
    return res.status(401).json({ error: 'Se requiere iniciar sesión como administrador.' })
  }

  let datos
  try {
    datos = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return res.status(401).json({ error: 'Sesión inválida o expirada.' })
  }

  const { rows } = await pool.query(
    'SELECT id_admin AS id, correo, nombre FROM administrador WHERE id_admin = $1 AND activo',
    [datos.id]
  )
  if (!rows[0]) {
    return res.status(401).json({ error: 'Tu cuenta ya no es administradora.' })
  }
  req.admin = rows[0]
  next()
}
