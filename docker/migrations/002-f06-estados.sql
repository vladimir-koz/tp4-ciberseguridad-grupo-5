\set ON_ERROR_STOP on

-- F06: restringe pedidos.estado a los cinco valores del contrato.
-- Si encuentra estados desconocidos se detiene sin modificar datos: no se
-- inventan estados; el grupo decide cómo normalizarlos.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
LOCK TABLE pedidos IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
    desconocidos bigint;
BEGIN
    SELECT count(*) INTO desconocidos
      FROM pedidos
     WHERE estado NOT IN ('abierto', 'preparando', 'listo', 'entregado', 'cancelado');
    IF desconocidos > 0 THEN
        -- Solo la cantidad: el mensaje no expone datos de las filas.
        RAISE EXCEPTION 'F06: % pedidos con estado desconocido; la migración no modifica datos', desconocidos;
    END IF;
END $$;

ALTER TABLE pedidos
    ADD CONSTRAINT pedidos_estado_valido
    CHECK (estado IN ('abierto', 'preparando', 'listo', 'entregado', 'cancelado'));

INSERT INTO migraciones_origen (version) VALUES ('002-f06-estados');

COMMIT;
