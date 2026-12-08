import 'dotenv/config'
import pg from 'pg'

// Las columnas TIMESTAMP (sin zona) guardan la hora UTC de Supabase (now()).
// Leerlas como UTC para que el navegador las muestre en la hora local correcta.
pg.types.setTypeParser(1114, (valor) => new Date(valor.replace(' ', 'T') + 'Z'))

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
  // El pooler de Supabase (plan gratis) admite pocas conexiones: no acaparar.
  max: Number(process.env.DB_POOL_MAX) || 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
})

// Si Supabase cierra una conexión inactiva, registrar el error en vez de tumbar el servidor.
pool.on('error', (err) => {
  console.error('Error en una conexión inactiva de PostgreSQL:', err.message)
})
