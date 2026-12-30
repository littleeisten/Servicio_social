import { useState } from 'react'
import Modal from './Modal'
import { useData } from '../context/DataContext'

export default function ModalBaja({ onClose }) {
  const { profesores, crearBaja } = useData()
  const conAlumnos = profesores.filter((p) => p.alumnos.length > 0)
  const [profId, setProfId] = useState(conAlumnos[0]?.id ?? '')
  const [elegida, setElegida] = useState('')
  const [motivo, setMotivo] = useState('')
  const [tipoSalida, setTipoSalida] = useState('BAJA')
  const [error, setError] = useState('')

  const prof = profesores.find((p) => p.id === Number(profId))
  const alumnos = prof?.alumnos ?? []
  // Si no tocó el select de alumno, toma el primero disponible
  const boleta = elegida || alumnos.find((a) => !a.bajaPendiente)?.boleta || ''

  const cambiarProfesor = (e) => {
    setProfId(e.target.value)
    setElegida('')
  }

  const enviar = async (e) => {
    e.preventDefault()
    try {
      await crearBaja({ profId, boleta, motivo, tipoSalida })
      alert('Solicitud de BAJA enviada.')
      onClose()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal titulo="Solicitar Baja de Asesorado" icono="bi-person-dash" headerClass="bg-warning text-dark" cerrarBlanco={false} botonClass="btn-warning fw-bold" onClose={onClose} onSubmit={enviar} error={error} textoEnviar="Enviar Solicitud de Baja">
      <div className="mb-3">
        <label className="form-label fw-semibold">1. Selecciona al Asesor</label>
        <select value={profId} onChange={cambiarProfesor} className="form-select" required>
          {conAlumnos.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.alumnos.length} alumnos)</option>)}
        </select>
      </div>
      <div className="mb-3">
        <label className="form-label fw-semibold">2. Selecciona al Alumno a dar de baja</label>
        <select value={boleta} onChange={(e) => setElegida(e.target.value)} className="form-select" required>
          {alumnos.map((a) => (
            <option key={a.boleta} value={a.boleta} disabled={a.bajaPendiente}>
              {a.boleta} - {a.nombre}{a.bajaPendiente ? ' (Ya tiene baja en revisión)' : ''}
            </option>
          ))}
        </select>
      </div>
      <div className="mb-3">
        <label className="form-label fw-semibold">3. Tipo de salida</label>
        <select value={tipoSalida} onChange={(e) => setTipoSalida(e.target.value)} className="form-select">
          <option value="BAJA">Baja definitiva</option>
          <option value="CORRECCION">Quitar de este asesor (error o cambio de asesor)</option>
          <option value="EGRESO" disabled>Egreso / titulación (próximamente: requiere carta PDF)</option>
        </select>
        <div className="form-text">
          {tipoSalida === 'BAJA'
            ? 'El alumno deja el posgrado y, según el reglamento, no podrá volver a inscribirse.'
            : 'Solo se quita al alumno de este asesor. No cuenta como baja y podrá darse de alta de nuevo.'}
        </div>
      </div>
      <div className="mb-3">
        <label className="form-label fw-semibold">4. Motivo</label>
        <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} className="form-control" rows="3" placeholder="Ej. Examen de grado aprobado / Cambio de tema" required />
      </div>
    </Modal>
  )
}
