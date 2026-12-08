-- ============================================================
-- 005: Carga masiva inicial en una sola llamada.
--
-- Uso (desde el SQL Editor de Supabase o el backend):
--   SELECT fn_carga_masiva('{
--     "programas": [
--       {"nombre": "Maestría en Ciencias de la Computación",
--        "subprogramas": ["Inteligencia Artificial", "Redes y Seguridad"]}
--     ],
--     "asesores": [
--       {"nombre": "Juan Pérez", "correo": "juan.perez@ipn.mx",
--        "programa": "Maestría en Ciencias de la Computación"}
--     ],
--     "alumnos": [
--       {"matricula": "2021630123", "nombre": "Ana Torres", "correo": "ana@alumno.ipn.mx",
--        "subprograma": "Inteligencia Artificial", "correo_asesor": "juan.perez@ipn.mx",
--        "programa": "(opcional, si el subprograma se repite en varios programas)",
--        "nombre_coasesor": "(opcional)", "correo_coasesor": "(opcional)",
--        "semestre_actual": 1, "semestres_max": 5, "fecha_ingreso": "2024-08-01"}
--     ]
--   }'::jsonb);
--
-- Todo o nada: si una fila falla, no se guarda nada y el error dice cuál.
-- Se puede volver a ejecutar: lo que ya existe no se duplica.
-- ============================================================

CREATE OR REPLACE FUNCTION fn_carga_masiva(p_datos jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_err   text;
    n_prog  int;
    n_sub   int;
    n_ase   int;
    n_coa   int;
    n_alu   int;
    n_total int;
BEGIN
    -- 1) Programas
    INSERT INTO programa (nombre)
    SELECT DISTINCT trim(x->>'nombre')
    FROM jsonb_array_elements(coalesce(p_datos->'programas', '[]')) x
    WHERE coalesce(trim(x->>'nombre'), '') <> ''
    ON CONFLICT (nombre) DO NOTHING;
    GET DIAGNOSTICS n_prog = ROW_COUNT;

    -- 2) Subprogramas
    INSERT INTO subprograma (id_programa, nombre)
    SELECT DISTINCT p.id_programa, trim(s.value #>> '{}')
    FROM jsonb_array_elements(coalesce(p_datos->'programas', '[]')) x
    JOIN programa p ON p.nombre = trim(x->>'nombre')
    CROSS JOIN jsonb_array_elements(coalesce(x->'subprogramas', '[]')) s
    WHERE coalesce(trim(s.value #>> '{}'), '') <> ''
    ON CONFLICT (id_programa, nombre) DO NOTHING;
    GET DIAGNOSTICS n_sub = ROW_COUNT;

    -- 3) Asesores (profesores)
    SELECT string_agg(DISTINCT trim(x->>'programa'), ', ') INTO v_err
    FROM jsonb_array_elements(coalesce(p_datos->'asesores', '[]')) x
    WHERE coalesce(trim(x->>'programa'), '') <> ''
      AND NOT EXISTS (SELECT 1 FROM programa p WHERE p.nombre = trim(x->>'programa'));
    IF v_err IS NOT NULL THEN
        RAISE EXCEPTION 'Asesores con programa inexistente: %', v_err;
    END IF;

    INSERT INTO asesor (nombre, correo, id_programa)
    SELECT DISTINCT ON (trim(x->>'correo'))
           trim(x->>'nombre'), trim(x->>'correo'), p.id_programa
    FROM jsonb_array_elements(coalesce(p_datos->'asesores', '[]')) x
    LEFT JOIN programa p ON p.nombre = trim(x->>'programa')
    WHERE coalesce(trim(x->>'correo'), '') <> ''
    ORDER BY trim(x->>'correo')
    ON CONFLICT (correo) DO UPDATE
        SET nombre      = EXCLUDED.nombre,
            id_programa = coalesce(EXCLUDED.id_programa, asesor.id_programa);
    GET DIAGNOSTICS n_ase = ROW_COUNT;

    -- 4) Coasesores (vienen dentro de cada alumno)
    INSERT INTO coasesor (nombre, correo)
    SELECT DISTINCT ON (trim(x->>'correo_coasesor'))
           coalesce(nullif(trim(x->>'nombre_coasesor'), ''), trim(x->>'correo_coasesor')),
           trim(x->>'correo_coasesor')
    FROM jsonb_array_elements(coalesce(p_datos->'alumnos', '[]')) x
    WHERE coalesce(trim(x->>'correo_coasesor'), '') <> ''
    ORDER BY trim(x->>'correo_coasesor')
    ON CONFLICT (correo) DO UPDATE SET nombre = EXCLUDED.nombre;
    GET DIAGNOSTICS n_coa = ROW_COUNT;

    -- 5) Alumnos: resolver ids y validar antes de insertar
    DROP TABLE IF EXISTS _carga_alumnos;
    CREATE TEMP TABLE _carga_alumnos ON COMMIT DROP AS
    SELECT trim(x->>'matricula')                         AS matricula,
           trim(x->>'nombre')                            AS nombre,
           trim(x->>'correo')                            AS correo,
           trim(x->>'subprograma')                       AS subprograma,
           trim(x->>'correo_asesor')                     AS correo_asesor,
           coalesce((x->>'semestre_actual')::int, 1)     AS semestre_actual,
           coalesce((x->>'semestres_max')::int, 5)       AS semestres_max,
           coalesce((x->>'fecha_ingreso')::date, CURRENT_DATE) AS fecha_ingreso,
           (SELECT array_agg(sp.id_subprograma)
              FROM subprograma sp JOIN programa p ON p.id_programa = sp.id_programa
             WHERE sp.nombre = trim(x->>'subprograma')
               AND (coalesce(trim(x->>'programa'), '') = '' OR p.nombre = trim(x->>'programa'))
           )                                             AS ids_sub,
           (SELECT a.id_asesor FROM asesor a
             WHERE lower(a.correo) = lower(trim(x->>'correo_asesor')))   AS id_asesor,
           (SELECT c.id_coasesor FROM coasesor c
             WHERE c.correo = nullif(trim(x->>'correo_coasesor'), ''))   AS id_coasesor
    FROM jsonb_array_elements(coalesce(p_datos->'alumnos', '[]')) x;

    SELECT string_agg(matricula, ', ') INTO v_err FROM _carga_alumnos
    WHERE coalesce(matricula, '') = '' OR coalesce(nombre, '') = '' OR coalesce(correo, '') = '';
    IF v_err IS NOT NULL OR EXISTS (SELECT 1 FROM _carga_alumnos WHERE coalesce(matricula, '') = '') THEN
        RAISE EXCEPTION 'Alumnos sin matrícula, nombre o correo: %', coalesce(v_err, '(sin matrícula)');
    END IF;

    SELECT string_agg(matricula || ' ("' || coalesce(subprograma, '') || '")', ', ') INTO v_err
    FROM _carga_alumnos WHERE coalesce(cardinality(ids_sub), 0) = 0;
    IF v_err IS NOT NULL THEN
        RAISE EXCEPTION 'Subprograma inexistente para: %', v_err;
    END IF;

    SELECT string_agg(matricula || ' ("' || subprograma || '")', ', ') INTO v_err
    FROM _carga_alumnos WHERE cardinality(ids_sub) > 1;
    IF v_err IS NOT NULL THEN
        RAISE EXCEPTION 'Subprograma repetido en varios programas, indica "programa" para: %', v_err;
    END IF;

    SELECT string_agg(matricula || ' (' || coalesce(correo_asesor, 'sin correo') || ')', ', ') INTO v_err
    FROM _carga_alumnos WHERE id_asesor IS NULL;
    IF v_err IS NOT NULL THEN
        RAISE EXCEPTION 'Asesor no registrado para: %', v_err;
    END IF;

    SELECT string_agg(matricula, ', ') INTO v_err
    FROM _carga_alumnos WHERE semestre_actual > semestres_max;
    IF v_err IS NOT NULL THEN
        RAISE EXCEPTION 'semestre_actual mayor que semestres_max (eso es un egresado): %', v_err;
    END IF;

    SELECT string_agg(matricula, ', ') INTO v_err FROM (
        SELECT matricula FROM _carga_alumnos GROUP BY matricula HAVING count(*) > 1
    ) d;
    IF v_err IS NOT NULL THEN
        RAISE EXCEPTION 'Matrículas repetidas en la carga: %', v_err;
    END IF;

    -- El trigger trg_limite_asesor sigue validando el máximo de 5 alumnos por asesor.
    INSERT INTO alumno (matricula, nombre, correo, id_subprograma, id_asesor, id_coasesor,
                        semestre_actual, semestres_max, fecha_ingreso)
    SELECT matricula, nombre, correo, ids_sub[1], id_asesor, id_coasesor,
           semestre_actual, semestres_max, fecha_ingreso
    FROM _carga_alumnos
    ORDER BY matricula
    ON CONFLICT (matricula) DO NOTHING;
    GET DIAGNOSTICS n_alu = ROW_COUNT;

    SELECT count(*) INTO n_total FROM _carga_alumnos;
    DROP TABLE IF EXISTS _carga_alumnos;

    RETURN jsonb_build_object(
        'programas_nuevos',    n_prog,
        'subprogramas_nuevos', n_sub,
        'asesores',            n_ase,
        'coasesores',          n_coa,
        'alumnos_nuevos',      n_alu,
        'alumnos_ya_existian', n_total - n_alu
    );
END;
$$;

-- Que nadie pueda llamarla desde la API pública de Supabase (anon / authenticated).
REVOKE ALL ON FUNCTION fn_carga_masiva(jsonb) FROM PUBLIC, anon, authenticated;
