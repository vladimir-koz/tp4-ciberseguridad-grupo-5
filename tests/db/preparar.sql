\set ON_ERROR_STOP on
\getenv test_password ORIGEN_TEST_DB_PASSWORD

\if :{?test_password}
\else
DO $$ BEGIN
  RAISE EXCEPTION 'Falta ORIGEN_TEST_DB_PASSWORD';
END $$;
\endif

SELECT length(:'test_password') > 0
  AND NOT EXISTS (SELECT FROM pg_database WHERE datname = 'origen_test')
  AND NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'origen_test_app')
  AS entorno_nuevo
\gset
\if :entorno_nuevo
\else
DO $$ BEGIN
  RAISE EXCEPTION 'Se necesita una contraseña y nombres de prueba aún libres';
END $$;
\endif

SET password_encryption = 'scram-sha-256';
SELECT format(
    'CREATE ROLE origen_test_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT PASSWORD %L',
    :'test_password'
)
\gexec

CREATE DATABASE origen_test;
\connect origen_test

REVOKE ALL ON DATABASE origen_test FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE origen_test TO origen_test_app;
GRANT USAGE ON SCHEMA public TO origen_test_app;

\ir ../../docker/initdb/01-esquema.sql

GRANT SELECT, INSERT, UPDATE, DELETE
ON usuarios, productos, pedidos, pedido_items, comentarios TO origen_test_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO origen_test_app;
COMMENT ON DATABASE origen_test IS 'cafeteria-origen:testing';

\ir actualizar-f04.sql

\ir actualizar-f06.sql
