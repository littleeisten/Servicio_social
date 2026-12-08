import { useEffect, useRef, useState } from 'react'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const SCRIPT_URL = 'https://accounts.google.com/gsi/client'

// Carga una sola vez la librería de Google Identity Services
let cargaScript = null
function cargarGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!cargaScript) {
    cargaScript = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = SCRIPT_URL
      s.async = true
      s.onload = resolve
      s.onerror = () => {
        cargaScript = null
        reject(new Error('No se pudo cargar el inicio de sesión de Google. Revisa tu conexión.'))
      }
      document.head.appendChild(s)
    })
  }
  return cargaScript
}

// Botón oficial "Iniciar sesión con Google". Llama a onCredential(token) al elegir cuenta.
export default function BotonGoogle({ onCredential, onError }) {
  const contenedor = useRef(null)
  const callback = useRef(onCredential)
  const [error, setError] = useState(CLIENT_ID ? '' : 'Falta configurar VITE_GOOGLE_CLIENT_ID.')

  useEffect(() => {
    callback.current = onCredential
  }, [onCredential])

  useEffect(() => {
    if (!CLIENT_ID) return
    let activo = true
    cargarGoogle()
      .then(() => {
        if (!activo || !contenedor.current) return
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (resp) => callback.current(resp.credential),
          ux_mode: 'popup',
        })
        window.google.accounts.id.renderButton(contenedor.current, {
          theme: 'filled_black',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
          locale: 'es',
          width: 280,
        })
      })
      .catch((e) => {
        if (activo) {
          setError(e.message)
          onError?.(e)
        }
      })
    return () => {
      activo = false
    }
  }, [onError])

  return (
    <>
      <div ref={contenedor} className="d-flex justify-content-center" />
      {error && <div className="alert alert-warning py-2 mt-2 small">{error}</div>}
    </>
  )
}
