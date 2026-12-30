-- HydroAtlas : stations, mesures et vues publiées par QGIS Server
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA hydro;

CREATE TABLE hydro.station (
    code text PRIMARY KEY,
    nom text NOT NULL,
    categorie text NOT NULL CHECK (categorie IN ('publique', 'fictive')),
    -- Champs propres aux stations fictives. NULL signifie « non mesuré » ou « inconnu », jamais zéro.
    debit_m3s numeric(8, 2),
    alerte boolean,
    geom geometry(Point, 2154) NOT NULL
);
CREATE INDEX station_geom_idx ON hydro.station USING gist (geom);

-- Une mesure absente n'a pas de ligne ici.
CREATE TABLE hydro.mesure (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code text NOT NULL REFERENCES hydro.station,
    instant timestamptz NOT NULL,
    hauteur_m numeric(7, 3) NOT NULL,
    UNIQUE (code, instant)
);

-- Les créneaux de 5 minutes sont générés, puis rapprochés des mesures :
-- un créneau sans mesure ressort avec une hauteur NULL au lieu de disparaître.
CREATE VIEW hydro.v_serie AS
WITH bornes AS (
    SELECT min(instant) AS debut, max(instant) AS fin FROM hydro.mesure
)
SELECT s.code || '-' || to_char(c.instant AT TIME ZONE 'UTC', 'YYYYMMDDHH24MI') AS cle,
       s.code,
       to_char(c.instant AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS instant_utc,
       m.hauteur_m::double precision AS hauteur_m
FROM hydro.station s
CROSS JOIN bornes b
CROSS JOIN LATERAL generate_series(b.debut, b.fin, interval '5 minutes') AS c(instant)
LEFT JOIN hydro.mesure m ON m.code = s.code AND m.instant = c.instant
WHERE s.categorie = 'publique';

CREATE VIEW hydro.v_station_publique AS
SELECT s.code, s.nom, d.hauteur_m::double precision AS hauteur_m,
       to_char(d.instant AT TIME ZONE 'Europe/Paris', 'DD/MM/YYYY HH24:MI') AS releve_le,
       s.geom
FROM hydro.station s
LEFT JOIN LATERAL (
    SELECT hauteur_m, instant FROM hydro.mesure WHERE code = s.code ORDER BY instant DESC LIMIT 1
) d ON true
WHERE s.categorie = 'publique';

CREATE VIEW hydro.v_station_fictive AS
SELECT code, nom, debit_m3s::double precision AS debit_m3s, alerte, geom
FROM hydro.station
WHERE categorie = 'fictive';

-- QGIS Server se connecte avec un compte en lecture seule.
CREATE ROLE lecteur LOGIN PASSWORD 'lecteur';
GRANT USAGE ON SCHEMA hydro TO lecteur;
GRANT SELECT ON ALL TABLES IN SCHEMA hydro TO lecteur;
