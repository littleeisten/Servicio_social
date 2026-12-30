-- Tipos de salida de un alumno:
--   BAJA       = baja definitiva (queda en alumno_baja, no puede reinscribirse)
--   EGRESO     = titulado (queda en alumno_egresado, con carta)
--   CORRECCION = solo se quita del asesor (por error o cambio); puede volver a darse de alta
BEGIN;

ALTER TABLE solicitud DROP CONSTRAINT IF EXISTS solicitud_tipo_salida_check;
ALTER TABLE solicitud
  ADD CONSTRAINT solicitud_tipo_salida_check
  CHECK (tipo_salida IN ('BAJA', 'EGRESO', 'CORRECCION'));

COMMIT;
