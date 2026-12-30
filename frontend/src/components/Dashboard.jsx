import { useEffect, useState } from 'react'
import { getEstadisticas, descargarInforme, LIMITE_ASESORADOS } from '../services/api'

// Resumen para el administrador. "version" cambia cuando se resuelve una
// solicitud, para volver a pedir los datos.
export default function Dashboard({ version }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [bajando, setBajando] = useState(false)

  useEffect(() => {
    getEstadisticas().then(setD).catch((e) => setError(e.message))
  }, [version])

  const bajar = async () => {
    setBajando(true)
    try {
      await descargarInforme()
    } catch (e) {
      alert(e.message)
    } finally {
      setBajando(false)
    }
  }

  if (error) return <div className="alert alert-danger">{error}</div>
  if (!d) return null

  const max = Math.max(1, ...d.porAsesor.map((a) => a.egresados))
  const tarjetas = [
    ['Titulados', d.egresados, 'bi-mortarboard-fill'],
    ['Profesores que han titulado', d.profesoresConTitulados, 'bi-person-check-fill'],
    ['Alumnos actuales', d.activos, 'bi-people-fill'],
    ['Bajas', d.bajas, 'bi-person-dash-fill'],
  ]

  return (
    <div className="card shadow-sm p-4 mb-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <h5 className="fw-bold mb-0"><i className="bi bi-bar-chart-fill me-2"></i>Resumen</h5>
        <button className="btn btn-dark btn-sm" onClick={bajar} disabled={bajando}>
          <i className="bi bi-file-earmark-pdf-fill me-1"></i>
          {bajando ? 'Generando...' : 'Descargar informe PDF'}
        </button>
      </div>

      <div className="row g-2 g-md-3 mb-4">
        {tarjetas.map(([titulo, valor, icono]) => (
          <div className="col-6 col-lg-3" key={titulo}>
            <div className="border rounded-3 p-3 h-100 bg-white">
              <i className={`bi ${icono} fs-4 text-primary`}></i>
              <div className="fs-2 fw-bold lh-1 my-1">{valor}</div>
              <div className="text-muted small">{titulo}</div>
            </div>
          </div>
        ))}
      </div>

      <h6 className="fw-bold mb-3">Alumnos titulados por profesor</h6>
      {d.porAsesor.map((a) => (
        <div className="mb-3" key={a.id}>
          <div className="d-flex justify-content-between align-items-baseline gap-2">
            <span className="fw-medium">{a.nombre}</span>
            <span className="fw-bold">{a.egresados}</span>
          </div>
          <div className="progress mb-1" style={{ height: '8px' }}>
            <div className="progress-bar" style={{ width: `${(a.egresados / max) * 100}%`, background: 'var(--guinda)' }}></div>
          </div>
          <small className="text-muted">
            {a.activos} actuales · {Math.max(0, LIMITE_ASESORADOS - a.activos)} espacios libres · {a.bajas} bajas
          </small>
        </div>
      ))}
    </div>
  )
}
