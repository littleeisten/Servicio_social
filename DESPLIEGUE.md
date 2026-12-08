# Despliegue en producción

| Parte | Servicio | Carpeta |
|---|---|---|
| Base de datos | Supabase (`nqrlumstttoizhexwncy`) | `database/` (ya aplicada, migraciones 001–007) |
| Login de administradores | Google (OAuth) | — |
| Backend (Express) | Render | `backend/` (`render.yaml` en la raíz) |
| Frontend (React + Vite) | Vercel | `frontend/` |

## 0. Subir el código a GitHub
Render y Vercel despliegan desde un repositorio de GitHub. `.env` y `node_modules` ya están en `.gitignore`.

## 0.5 Crear el ID de cliente de Google (una sola vez)
1. https://console.cloud.google.com → crea un proyecto (p. ej. "Sistema Posgrado").
2. **APIs y servicios → Pantalla de consentimiento de OAuth** (Google Auth Platform):
   tipo **Externo**, nombre de la app, tu correo de soporte. Solo usa los permisos básicos (correo y perfil).
   En **Público**, pulsa **Publicar app** (pasa a "En producción"; con permisos básicos Google no pide revisión).
   Si se queda en "Prueba", solo podrán entrar los correos que agregues como usuarios de prueba.
3. **Credenciales → Crear credenciales → ID de cliente de OAuth** → tipo **Aplicación web**.
   En **Orígenes de JavaScript autorizados** agrega:
   - `http://localhost:5173`
   - `https://<tu-app>.vercel.app` (cuando la tengas)
   No hace falta "URI de redireccionamiento".
4. Copia el **ID de cliente** (`….apps.googleusercontent.com`). No es secreto; va en el backend y en el frontend.

## 1. Backend en Render
1. render.com → **New → Blueprint** → elige el repositorio. Lee `render.yaml`.
2. Te pedirá:
   - `DATABASE_URL`: Supabase → **Connect** → **Session pooler** (puerto 5432), con la contraseña de la base.
   - `GOOGLE_CLIENT_ID`: el del paso 0.5.
   - `CORS_ORIGIN`: de momento `http://localhost:5173`; en el paso 3 pones la URL de Vercel.
3. `JWT_SECRET` lo genera Render solo.
4. Al terminar, abre `https://<tu-servicio>.onrender.com/api/salud` → debe responder `{"ok":true,...}`.

## 2. Frontend en Vercel
1. vercel.com → **Add New → Project** → el mismo repositorio.
2. **Root Directory:** `frontend` (Vercel detecta Vite).
3. **Environment Variables:**
   - `VITE_API_URL = https://<tu-servicio>.onrender.com/api`
   - `VITE_GOOGLE_CLIENT_ID =` el mismo ID del paso 0.5
4. Deploy. Si cambias `VITE_API_URL` después, hay que volver a desplegar (se incrusta al compilar).

## 3. Unir todo
- Render → servicio → **Environment** → `CORS_ORIGIN = https://<tu-app>.vercel.app` (sin `/` final; varias URLs separadas por comas).
- Google Cloud → tu ID de cliente → agrega `https://<tu-app>.vercel.app` en **Orígenes de JavaScript autorizados**.

## 3.5 Primer administrador
Supabase → SQL Editor (solo esta vez; los siguientes se agregan desde el panel):
```sql
INSERT INTO administrador (correo, nombre) VALUES ('tu.correo@gmail.com', 'Tu nombre');
```
Entra a `/admin` → **Iniciar sesión con Google**. En la tarjeta **Administradores** autoriza el correo de la otra persona.
Quitar a alguien lo desactiva (conserva quién aprobó cada solicitud) y pierde el acceso al instante.
Hay dos formas de entrar: **Google** o **correo + contraseña**. La contraseña solo la tienen los administradores creados con ella (p. ej. `Admin@admin.com`); los que se autorizan desde el panel entran con Google.

## 4. Que dure (mínimo 2 años)
- **Monitor gratis (UptimeRobot o cron-job.org):** que visite `/api/salud` cada 5–10 min.
  Evita que Render se duerma, mantiene activa Supabase (el plan gratis se pausa tras ~7 días sin uso) y te avisa por correo si se cae.
- **Copias de seguridad:** el plan gratis de Supabase no tiene. Opción segura: Supabase Pro (copias diarias). Si no, haz un respaldo mensual (Supabase → Database → Backups / `pg_dump`).
- **Cuentas:** crea Render, Vercel, Supabase, Google Cloud y UptimeRobot con un correo institucional/compartido, no personal, para que alguien más pueda mantenerlo.

## Cargar datos reales
Supabase → SQL Editor → `SELECT fn_carga_masiva('{...}'::jsonb);` (formato en `database/migraciones/005_carga_masiva.sql`).
