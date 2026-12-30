import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useData } from '../context/DataContext'
import { LIMITE_ASESORADOS } from '../services/api'

const TITULOS = {
  '/': 'Apartado: Profesor',
  '/alumnos': 'Apartado: Alumno',
  '/altas-bajas': 'Apartado: Altas / Bajas',
  '/admin': 'Apartado: Administrador',
}

const NAV = [
  { to: '/', end: true, icono: 'bi-person-badge', texto: 'Profesor' },
  { to: '/alumnos', icono: 'bi-mortarboard', texto: 'Alumno' },
  { to: '/altas-bajas', icono: 'bi-arrow-left-right', texto: 'Altas / Bajas', contador: true },
  { to: '/admin', icono: 'bi-shield-lock', texto: 'Administrador' },
]

const claseNav = ({ isActive }) => 'nav-link d-flex justify-content-between align-items-center' + (isActive ? ' active' : '')

function Kpi({ color, icono, titulo, valor, nota }) {
  return (
    <div className="col-4">
      <div className="card stat-card kpi bg-white h-100">
        <div className={`kpi-icono bg-${color} text-white`}><i className={`bi ${icono}`}></i></div>
        <div>
          <div className="kpi-titulo">{titulo}</div>
          <div className="kpi-valor">{valor}</div>
          <small className="text-muted d-none d-md-block">{nota}</small>
        </div>
      </div>
    </div>
  )
}

export default function Layout() {
  const { profesores, solicitudes, esAdmin, admin, logout, cargando, error } = useData()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const totalAlumnos = profesores.reduce((acc, p) => acc + p.alumnos.length, 0)
  const lugaresLibres = profesores.length * LIMITE_ASESORADOS - totalAlumnos

  const cerrarSesion = () => {
    logout()
    navigate('/admin')
  }

  return (
    <div className="app">
      {/* BARRA LATERAL (computadora) */}
      <aside className="sidebar d-none d-md-flex flex-column justify-content-between p-3">
        <div>
          <div className="text-center my-3">
            <i className="bi bi-mortarboard-fill fs-1 text-info"></i>
            <h5 className="fw-bold mt-2 mb-0">Posgrado</h5>
            <small className="text-light opacity-75">Gestión de Asesores</small>
          </div>
          <hr className="border-light opacity-25" />
          <ul className="nav flex-column mt-4">
            {NAV.map((n) => (
              <li className="nav-item" key={n.to}>
                <NavLink to={n.to} end={n.end} className={claseNav}>
                  <span><i className={`bi ${n.icono} me-2`}></i>{n.texto}</span>
                  {n.contador && <span className="badge bg-danger rounded-pill">{solicitudes.length}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
        <div className="mb-3">
          <hr className="border-light opacity-25" />
          {esAdmin
            ? <a className="nav-link text-warning" role="button" onClick={cerrarSesion}><i className="bi bi-box-arrow-left me-2"></i> Cerrar sesión</a>
            : <small className="text-light opacity-50 d-block text-center">Sistema Posgrado</small>}
        </div>
      </aside>

      {/* CONTENIDO */}
      <main className="contenido">
        {/* Barra superior (teléfono) */}
        <div className="topbar-movil d-md-none">
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-mortarboard-fill fs-4"></i>
            <div className="lh-1"><strong>Posgrado</strong><br /><small className="opacity-75">Gestión de Asesores</small></div>
          </div>
          {esAdmin && <button className="btn btn-sm btn-outline-light" onClick={cerrarSesion}><i className="bi bi-box-arrow-left"></i></button>}
        </div>

        <div className="encabezado">
          <h1 className="titulo">{TITULOS[pathname] ?? ''}</h1>
          {esAdmin
            ? <span className="badge bg-dark px-3 py-2"><i className="bi bi-shield-check me-1 text-info"></i> Administrador: {admin?.nombre || admin?.correo}</span>
            : <span className="badge bg-light text-dark border px-3 py-2"><i className="bi bi-eye me-1 text-primary"></i> Consulta Pública</span>}
        </div>

        <div className="row g-2 g-md-3 mb-4">
          <Kpi color="primary" icono="bi-people-fill" titulo="Profesores" valor={profesores.length} nota="Asesores activos" />
          <Kpi color="success" icono="bi-mortarboard-fill" titulo="Alumnos" valor={totalAlumnos} nota="Asesorados inscritos" />
          <Kpi color="info" icono="bi-check2-circle" titulo="Lugares libres" valor={lugaresLibres} nota={`Cupo máximo: ${LIMITE_ASESORADOS} por asesor`} />
        </div>

        {error && <div className="alert alert-danger"><i className="bi bi-exclamation-triangle me-2"></i>{error}</div>}
        {cargando ? <p className="text-muted">Cargando…</p> : <Outlet />}
      </main>

      {/* NAVEGACIÓN INFERIOR (teléfono) */}
      <nav className="bottom-nav d-md-none">
        {NAV.map((n) => (
          <NavLink to={n.to} end={n.end} key={n.to}>
            <i className={`bi ${n.icono}`}></i>
            <span>{n.texto}</span>
            {n.contador && solicitudes.length > 0 && <span className="contador">{solicitudes.length}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
