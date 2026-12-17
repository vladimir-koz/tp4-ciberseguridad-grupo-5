\set ON_ERROR_STOP on

BEGIN;
SET LOCAL search_path = public, pg_catalog;
LOCK TABLE pedidos, pedido_items IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
    cabeceras record;
    detalle record;
BEGIN
    SELECT count(*) AS pedidos,
           count(*) FILTER (WHERE creado_en IS NULL) AS fechas_nulas,
           count(*) FILTER (WHERE NOT isfinite(creado_en)) AS fechas_no_finitas,
           count(*) FILTER (WHERE isfinite(creado_en) AND abs(extract(epoch FROM creado_en)) > 8640000000000) AS fechas_fuera_iso,
           count(*) FILTER (WHERE estado NOT IN ('abierto', 'preparando', 'listo', 'entregado', 'cancelado')) AS estados_desconocidos,
           count(*) FILTER (WHERE total::text IN ('NaN', 'Infinity', '-Infinity')) AS totales_no_finitos,
           count(*) FILTER (WHERE total::text NOT IN ('NaN', 'Infinity', '-Infinity') AND total <> trunc(total)) AS totales_fraccionarios,
           count(*) FILTER (WHERE total::text NOT IN ('NaN', 'Infinity', '-Infinity') AND total NOT BETWEEN -2147483648 AND 2147483647) AS totales_fuera_int,
           count(*) FILTER (WHERE mesa IN ('1','2','3','4','5','6','7','8','9','10')) AS mesas_canonicas,
           count(*) FILTER (WHERE mesa NOT IN ('1','2','3','4','5','6','7','8','9','10')) AS mesas_pendientes,
           count(*) FILTER (WHERE mesa IS NULL) AS pedidos_sin_evidencia_mesa
      INTO cabeceras FROM pedidos;
    SELECT count(*) AS items,
           count(*) FILTER (WHERE subtotal::text IN ('NaN', 'Infinity', '-Infinity')) AS subtotales_no_finitos,
           count(*) FILTER (WHERE subtotal::text NOT IN ('NaN', 'Infinity', '-Infinity') AND subtotal <> trunc(subtotal)) AS subtotales_fraccionarios,
           count(*) FILTER (WHERE subtotal::text NOT IN ('NaN', 'Infinity', '-Infinity') AND subtotal NOT BETWEEN -2147483648 AND 2147483647) AS subtotales_fuera_int
      INTO detalle
      FROM (SELECT precio_unitario * cantidad AS subtotal FROM pedido_items) AS ventas;

    RAISE NOTICE 'F04 diagnóstico de cabeceras por fecha, estado, mesa y total: %', row_to_json(cabeceras);
    RAISE NOTICE 'F04 diagnóstico de detalle: %', row_to_json(detalle);
    -- El esquema TP4 no tiene una marca comprobable de retiro.
    RAISE NOTICE 'F04 retiros confirmados en origen TP4: 0';
    IF cabeceras.fechas_nulas + cabeceras.fechas_no_finitas + cabeceras.fechas_fuera_iso > 0 THEN
        RAISE EXCEPTION 'F04: fechas incompatibles; el esquema TP4 se conserva';
    END IF;
    IF cabeceras.estados_desconocidos + cabeceras.totales_no_finitos
       + cabeceras.totales_fraccionarios + cabeceras.totales_fuera_int
       + cabeceras.mesas_pendientes + cabeceras.pedidos_sin_evidencia_mesa
       + detalle.subtotales_no_finitos + detalle.subtotales_fraccionarios + detalle.subtotales_fuera_int > 0 THEN
        RAISE NOTICE 'F04: hay datos pendientes de compatibilidad para las lecturas históricas de F05/F06';
    END IF;
END $$;

CREATE TABLE mesas (
    id INTEGER PRIMARY KEY,
    numero INTEGER NOT NULL UNIQUE,
    habilitada BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO mesas (id, numero) VALUES
    (101, 1), (102, 2), (103, 3), (104, 4), (105, 5),
    (106, 6), (107, 7), (108, 8), (109, 9), (110, 10);

ALTER TABLE pedidos
    ADD COLUMN mesa_id INTEGER REFERENCES mesas(id),
    ADD COLUMN retiro_confirmado BOOLEAN NOT NULL DEFAULT FALSE,
    ALTER COLUMN creado_en SET NOT NULL;

UPDATE pedidos p
   SET mesa_id = m.id
  FROM mesas m
 WHERE p.mesa COLLATE "C" = m.numero::text;
CREATE INDEX idx_pedidos_mesa_id ON pedidos(mesa_id);

DO $$
DECLARE
    rol name;
BEGIN
    FOR rol IN SELECT rolname FROM pg_roles WHERE rolname IN ('origen_app', 'origen_test_app') LOOP
        EXECUTE format('GRANT SELECT ON public.mesas TO %I', rol);
    END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS migraciones_origen (
    version TEXT PRIMARY KEY,
    aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO migraciones_origen (version) VALUES ('001-f04-mesas');

COMMIT;
