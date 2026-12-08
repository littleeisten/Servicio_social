-- ============================================================
-- 007: Administradores con "Entrar con Google".
-- Solo cambia la estructura; no inserta ni modifica datos.
-- ============================================================

-- Ya no se usan contraseñas: el acceso lo valida Google.
ALTER TABLE administrador ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE administrador
    ADD COLUMN IF NOT EXISTS nombre        VARCHAR(150),
    ADD COLUMN IF NOT EXISTS activo        BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS ultimo_acceso TIMESTAMP;

-- Un mismo correo no puede repetirse aunque cambien mayúsculas/minúsculas.
CREATE UNIQUE INDEX IF NOT EXISTS ux_admin_correo_lower ON administrador (lower(correo));

-- Para dar de alta al primer administrador (ejecutar a mano en el SQL Editor):
--   INSERT INTO administrador (correo, nombre) VALUES ('tu.correo@gmail.com', 'Tu nombre');
