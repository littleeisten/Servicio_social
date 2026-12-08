import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import * as api from '../services/api'

const DataContext = createContext(null)
export const useData = () => useContext(DataContext)

export function DataProvider({ children }) {
  const [profesores, setProfesores] = useState([])
  const [solicitudes, setSolicitudes] = useState([])
  const [programas, setProgramas] = useState([])
  // null = sin sesión; objeto = administrador con sesión ({ id, correo, nombre })
  const [admin, setAdmin] = useState(null)
  const esAdmin = Boolean(admin)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const recargar = useCallback(async () => {
    try {
      const [p, s, prog] = await Promise.all([
        api.getProfesores(),
        api.getSolicitudes(),
        api.getProgramas(),
      ])
      setProfesores(p)
      setSolicitudes(s)
      setProgramas(prog)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    // Si hay un token guardado, confirmar con el servidor que sigue siendo válido
    const sesion = api.haySesion()
      ? api.getYo().then(setAdmin).catch(() => api.logout())
      : Promise.resolve()
    Promise.all([recargar(), sesion]).finally(() => setCargando(false))

    const alCerrar = () => setAdmin(null)
    window.addEventListener('sesion-cerrada', alCerrar)
    return () => window.removeEventListener('sesion-cerrada', alCerrar)
  }, [recargar])

  // Ejecuta una acción de la API y refresca los datos
  const conRecarga = (fn) => async (...args) => {
    await fn(...args)
    await recargar()
  }

  const value = {
    profesores,
    solicitudes,
    programas,
    esAdmin,
    admin,
    cargando,
    error,
    login: async (correo, password) => setAdmin(await api.login(correo, password)),
    loginGoogle: async (credential) => setAdmin(await api.loginGoogle(credential)),
    logout: () => {
      api.logout()
      setAdmin(null)
    },
    crearAlta: conRecarga(api.crearSolicitudAlta),
    crearBaja: conRecarga(api.crearSolicitudBaja),
    resolver: conRecarga(api.resolverSolicitud),
    agregarProfesor: conRecarga(api.agregarProfesor),
    eliminarProfesor: conRecarga(api.eliminarProfesor),
  }

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
