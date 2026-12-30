import { useCallback, useState } from 'react'
import { useData } from '../context/DataContext'
import { LIMITE_ASESORADOS } from '../services/api'
import ModalProfesor from '../components/ModalProfesor'
import Dashboard from '../components/Dashboard'
import { BadgeTipo, DetalleSolicitud } from '../components/SolicitudInfo'
import BotonGoogle from '../components/BotonGoogle'
import Administradores from '../components/Administradores'

function LoginAdmin() {
  const { login, loginGoogle } = useData()
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [entrando, setEntrando] = useState(false)

  const intentar = async (accion) => {
    setError('')
    setEntrando(true)
    try {
      await accion()
    } catch (err) {
      setError(err.message)
    } finally {
      setEntrando(false)
    }
  }

  const entrarGoogle = useCallback((credential) => intentar(() => loginGoogle(credential)), [loginGoogle]) // eslint-disable-line react-hooks/exhaustive-deps

  const entrarConPassword = (e) => {
    e.preventDefault()
    intentar(() => login(correo, password))
  }

  return (
    <div className="row justify-content-center my-4">
      <div className="col-md-5">
        <div className="card border-0 shadow-sm rounded-4 p-4">
          <div className="text-center mb-3">
            <div className="bg-dark text-white d-inline-block p-3 rounded-circle mb-2"><i className="bi bi-shield-lock-fill fs-3"></i></div>
            <h4 className="fw-bold mb-1">Acceso Administrador</h4>
            <p className="text-muted small">Solo pueden acceder los correos autorizados como administradores.</p>
          </div>

          <BotonGoogle onCredential={entrarGoogle} />

          <div className="d-flex align-items-center my-3 text-muted small">
            <hr className="flex-grow-1" /><span className="px-2">o con correo y contraseña</span><hr className="flex-grow-1" />
          </div>

          <form onSubmit={entrarConPassword}>
            <div className="mb-3">
              <label className="form-label fw-semibold">Correo</label>
              <input type="email" className="form-control" value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="username" required />
            </div>
            <div className="mb-3">
              <label className="form-label fw-semibold">Contraseña</label>
              <input type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            </div>
            <button type="submit" className="btn btn-dark w-100 py-2 fw-bold" disabled={entrando}>
              <i className="bi bi-box-arrow-in-right me-2"></i> {entrando ? 'Verificando…' : 'Iniciar sesión'}
            </button>
          </form>

          {error && <div className="alert alert-danger py-2 mt-3 mb-0">{error}</div>}
        </div>
      </div>
    </div>
  )
}

function PanelAdmin() {
  const { profesores, solicitudes, resolver, eliminarProfesor } = useData()
  const [modalProfesor, setModalProfesor] = useState(false)

  const intentar = (accion) => async () => {
    try {
      await accion()
    } catch (err) {
      alert(err.message)
    }
  }

  const borrarProfesor = (p) => {
    if (confirm(`¿Eliminar a ${p.nombre} del catálogo?`)) intentar(() => eliminarProfesor(p.id))()
  }

  return (
    <>
      <Dashboard version={solicitudes.length} />

      <div className="card border-0 shadow-sm rounded-3 p-4 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="fw-bold mb-0"><i className="bi bi-inbox-fill text-danger me-2"></i>Solicitudes Pendientes de Aprobación</h5>
          <span className="badge bg-primary">Control Administrativo</span>
        </div>
        <div className="table-responsive">
          <table className="table table-bordered align-middle tabla-movil">
            <thead className="table-light"><tr><th>Tipo</th><th>Profesor Asesor</th><th>Alumno y Detalles</th><th>Acción Administrativa</th></tr></thead>
            <tbody>
              {solicitudes.map((s) => (
                <tr key={s.id}>
                  <td data-label="Tipo"><BadgeTipo tipo={s.tipo} /></td>
                  <td data-label="Profesor">{s.profNombre}</td>
                  <td data-label="Alumno"><DetalleSolicitud s={s} admin /></td>
                  <td data-label="Acción">
                    <div className="d-flex gap-2">
                      <button className="btn btn-sm btn-success" onClick={intentar(() => resolver(s.id, true))}><i className="bi bi-check-lg me-1"></i> Aceptar</button>
                      <button className="btn btn-sm btn-danger" onClick={intentar(() => resolver(s.id, false))}><i className="bi bi-x-lg me-1"></i> Rechazar</button>
                    </div>
                  </td>
                </tr>
              ))}
              {solicitudes.length === 0 && <tr><td colSpan="4" className="text-center text-muted">No hay solicitudes por revisar.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card border-0 shadow-sm rounded-3 p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="fw-bold mb-0"><i className="bi bi-person-lines-fill text-dark me-2"></i>Gestión de Profesores Asesores</h5>
          <button className="btn btn-dark btn-sm" onClick={() => setModalProfesor(true)}><i className="bi bi-person-plus-fill me-1"></i> Dar de Alta Profesor</button>
        </div>
        <div className="table-responsive">
          <table className="table table-hover align-middle tabla-movil">
            <thead className="table-light"><tr><th>Nombre</th><th>Correo</th><th>Programa</th><th>Cupo Actual</th><th>Acciones</th></tr></thead>
            <tbody>
              {profesores.map((p) => (
                <tr key={p.id}>
                  <td className="fw-semibold" data-label="Nombre">{p.nombre}</td>
                  <td className="small" data-label="Correo">{p.correo}</td>
                  <td data-label="Programa">{p.programa}</td>
                  <td data-label="Cupo"><span className="badge bg-secondary">{p.alumnos.length} / {LIMITE_ASESORADOS}</span></td>
                  <td data-label="Acción"><button className="btn btn-sm btn-outline-danger" onClick={() => borrarProfesor(p)}><i className="bi bi-trash me-1"></i> Eliminar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Administradores />

      {modalProfesor && <ModalProfesor onClose={() => setModalProfesor(false)} />}
    </>
  )
}

export default function Admin() {
  const { esAdmin } = useData()
  return esAdmin ? <PanelAdmin /> : <LoginAdmin />
}
