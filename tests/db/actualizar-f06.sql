\set ON_ERROR_STOP on

-- Ejecutar con el rol de preparación, sobre un P04 autorizado y con F04 aplicada.
SELECT COALESCE((
    SELECT current_database() = 'origen_test'
       AND current_setting('server_version_num')::integer BETWEEN 160000 AND 169999
       AND shobj_description(base.oid, 'pg_database') = 'cafeteria-origen:testing'
       AND current_user <> 'origen_test_app'
       AND EXISTS (SELECT 1 FROM public.migraciones_origen WHERE version = '001-f04-mesas')
      FROM pg_catalog.pg_database base
     WHERE base.datname = current_database()
), false) AS destino_apto
\gset
\if :destino_apto
\else
DO $$ BEGIN
    RAISE EXCEPTION 'F06: se requiere el P04 de pruebas con F04 aplicada y un rol de preparación distinto del operativo';
END $$;
\endif

-- La misma reserva que usa setup-http evita coincidir con una suite activa.
SELECT pg_advisory_lock(256604);

SELECT NOT EXISTS (SELECT 1 FROM public.migraciones_origen WHERE version = '002-f06-estados') AS aplicar_f06
\gset
\if :aplicar_f06
\ir ../../docker/migrations/002-f06-estados.sql
\endif

SELECT pg_advisory_unlock(256604);
