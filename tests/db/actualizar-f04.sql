\set ON_ERROR_STOP on

-- Ejecutar con el rol de preparación, sobre un P04 autorizado.
SELECT COALESCE((
    SELECT current_database() = 'origen_test'
       AND current_setting('server_version_num')::integer BETWEEN 160000 AND 169999
       AND shobj_description(base.oid, 'pg_database') = 'cafeteria-origen:testing'
       AND current_user <> rol.rolname
       AND rol.rolcanlogin
       AND NOT (rol.rolsuper OR rol.rolcreatedb OR rol.rolcreaterole OR rol.rolreplication OR rol.rolbypassrls)
       AND NOT has_database_privilege(rol.rolname, base.datname, 'CREATE')
       AND NOT has_schema_privilege(rol.rolname, 'public', 'CREATE')
      FROM pg_catalog.pg_database base
      JOIN pg_catalog.pg_roles rol ON rol.rolname = 'origen_test_app'
     WHERE base.datname = current_database()
), false) AS destino_apto
\gset
\if :destino_apto
\else
DO $$ BEGIN
    RAISE EXCEPTION 'F04: se requiere un P04 PostgreSQL 16 verificado y un rol de preparación distinto del operativo';
END $$;
\endif

-- La misma reserva que usa setup-http evita coincidir con una suite activa.
SELECT pg_advisory_lock(256604);

\set aplicar_f04 true
SELECT to_regclass('public.migraciones_origen') IS NOT NULL AS hay_registro
\gset
\if :hay_registro
SELECT NOT EXISTS (SELECT 1 FROM public.migraciones_origen WHERE version = '001-f04-mesas') AS aplicar_f04
\gset
\endif
\if :aplicar_f04
\ir ../../docker/migrations/001-f04-mesas.sql
\endif

BEGIN;
DO $$ BEGIN
    IF NOT has_table_privilege('origen_test_app', 'public.mesas', 'SELECT')
       OR has_table_privilege('origen_test_app', 'public.mesas', 'INSERT,UPDATE,DELETE,TRUNCATE') THEN
        RAISE EXCEPTION 'F04: el rol operativo P04 debe poder leer mesas y carecer de permisos de escritura';
    END IF;
END $$;

-- Es una fixture de P04 y su ID queda fuera del inventario académico.
INSERT INTO public.mesas (id, numero, habilitada) VALUES (199, 99, FALSE)
ON CONFLICT (id) DO NOTHING;
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.mesas WHERE id = 199 AND numero = 99 AND NOT habilitada) THEN
        RAISE EXCEPTION 'F04: el ID reservado a la mesa deshabilitada de P04 tiene otros datos';
    END IF;
END $$;
COMMIT;

SELECT pg_advisory_unlock(256604);
