import { useCallback, useEffect, useState } from 'react'
import { useData } from '../context/DataContext'
import * as api from '../services/api'

const fecha = (v) => (v ? new Date(v).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Nunca')

// Tarjeta del panel: quién puede entrar como administrador
export default function Administradores() {
  const { admin } = useData()
  const [lista, setLista] = useState([])
  const [correo, setCorreo] = useState('')
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setLista(await api.getAdmins())
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const agregar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    try {
      await api.agregarAdmin({ correo, nombre })
      setCorreo('')
      setNombre('')
      await cargar()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  const quitar = async (a) => {
    if (!confirm(`¿Quitar el acceso de administrador a ${a.correo}?`)) return
    try {
      await api.quitarAdmin(a.id)
      await cargar()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="card border-0 shadow-sm rounded-3 p-4 mt-4">
      <h5 className="fw-bold mb-1"><i className="bi bi-shield-lock-fill text-dark me-2"></i>Administradores</h5>
      <p className="text-muted small mb-3">
        Estas personas pueden entrar con el botón de Google usando el correo indicado (o con su contraseña, si tienen una).
      </p>

      <form className="row g-2 mb-3" onSubmit={agregar}>
        <div className="col-md-5">
          <input type="email" className="form-control" placeholder="correo@gmail.com" value={correo}
            onChange={(e) => setCorreo(e.target.value)} required maxLength={150} />
        </div>
        <div className="col-md-4">
          <input type="text" className="form-control" placeholder="Nombre (opcional)" value={nombre}
            onChange={(e) => setNombre(e.target.value)} maxLength={150} />
        </div>
        <div className="col-md-3 d-grid">
          <button className="btn btn-dark" disabled={guardando}><i className="bi bi-person-plus-fill me-1"></i> Autorizar correo</button>
        </div>
      </form>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="table-responsive">
        <table className="table table-hover align-middle">
          <thead className="table-light"><tr><th>Correo</th><th>Nombre</th><th>Último acceso</th><th>Acciones</th></tr></thead>
          <tbody>
            {lista.map((a) => (
              <tr key={a.id}>
                <td className="fw-semibold">{a.correo} {a.id === admin?.id && <span className="badge bg-info text-dark ms-1">Tú</span>}</td>
                <td>{a.nombre ?? '—'}</td>
                <td className="small text-muted">{fecha(a.ultimoAcceso)}</td>
                <td>
                  {a.id !== admin?.id && (
                    <button className="btn btn-sm btn-outline-danger" onClick={() => quitar(a)}><i className="bi bi-person-x me-1"></i> Quitar</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
