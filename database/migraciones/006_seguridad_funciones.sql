-- ============================================================
-- 006: Cerrar las funciones a la API pública de Supabase.
-- No modifica datos. El backend entra como "postgres", así que no le afecta.
-- ============================================================

-- Nadie desde la API pública (anon / authenticated) puede ejecutar funciones de public.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Y tampoco las funciones que se creen en el futuro.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- Fijar search_path en las funciones que no lo tenían.
ALTER FUNCTION fn_avanzar_semestre()                    SET search_path = public;
ALTER FUNCTION fn_limite_asesor()                       SET search_path = public;
ALTER FUNCTION fn_extender_semestres(varchar, int)      SET search_path = public;
