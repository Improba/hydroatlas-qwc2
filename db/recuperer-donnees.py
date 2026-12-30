#!/usr/bin/env python3
"""Écrit db/02-donnees.sql : trois stations publiques (Hub'Eau) et huit stations fictives.

Hub'Eau ne conserve les observations en temps réel qu'environ un mois : le fichier produit
est donc versionné. Usage : python3 db/recuperer-donnees.py [début UTC] [fin UTC]
"""
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://hubeau.eaufrance.fr/api/v2/hydrometrie"
STATIONS = ["H505013001", "H510011001", "H510012001"]
DEBUT, FIN = (sys.argv[1:3] + ["2026-12-25T17:15:00Z", "2026-12-26T17:15:00Z"][len(sys.argv) - 1:])[:2]

# code, nom, débit (m³/s), alerte, x, y (Lambert-93) : positions choisies sur la Seine, valeurs inventées
FICTIVES = [
    ("FR-002417", "Pont de l'Orme", 0, False, 540680, 6926400),
    ("FR-002418", "Quai des Aulnes", 3.4, False, 541680, 6930900),
    ("FR-002419", "Bras du Héron", None, None, 541300, 6929100),
    ("FR-002420", "Île aux Joncs", 2.1, False, 540560, 6927500),
    ("FR-002421", "Gué des Saules", None, True, 544700, 6928700),
    ("FR-002422", "Moulin Neuf", None, None, 544620, 6930200),
    ("FR-002423", "Vanne du Clos", 5.2, False, 545100, 6926800),
    ("FR-002424", "Port aux Peupliers", 1.25, True, 545350, 6925100),
]


def lire(chemin, **params):
    with urllib.request.urlopen(f"{API}/{chemin}?{urllib.parse.urlencode(params)}", timeout=60) as r:
        return json.load(r)["data"]


def sql(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    return str(v) if isinstance(v, (int, float)) else "'" + v.replace("'", "''") + "'"


stations, mesures = [], []
for code in STATIONS:
    s = lire("referentiel/stations", code_station=code, format="json")[0]
    nom = s["libelle_station"].split(" - Station partenaire")[0]
    stations.append(
        f"({sql(code)}, {sql(nom)}, 'publique', NULL, NULL, "
        f"ST_Transform(ST_SetSRID(ST_MakePoint({s['longitude_station']}, {s['latitude_station']}), 4326), 2154))")
    for o in lire("observations_tr", code_entite=code, grandeur_hydro="H", size=5000, sort="asc",
                  date_debut_obs=DEBUT, date_fin_obs=FIN):
        if o["resultat_obs"] is not None:
            mesures.append(f"({sql(code)}, {sql(o['date_obs'])}, {o['resultat_obs'] / 1000:.3f})")
for code, nom, debit, alerte, x, y in FICTIVES:
    stations.append(f"({sql(code)}, {sql(nom)}, 'fictive', {sql(debit)}, {sql(alerte)}, "
                    f"ST_SetSRID(ST_MakePoint({x}, {y}), 2154))")

sortie = Path(__file__).with_name("02-donnees.sql")
sortie.write_text(
    f"-- Fichier produit par recuperer-donnees.py. Période : {DEBUT} à {FIN}.\n"
    "-- Hauteurs : Hub'Eau, station partenaire HAROPA, valeurs brutes non qualifiées (Licence Ouverte).\n"
    "-- Stations FR-0024xx : entièrement fictives.\n"
    "INSERT INTO hydro.station (code, nom, categorie, debit_m3s, alerte, geom) VALUES\n"
    + ",\n".join(stations) + ";\n\n"
    "INSERT INTO hydro.mesure (code, instant, hauteur_m) VALUES\n" + ",\n".join(mesures) + ";\n",
    encoding="utf-8")
print(f"{len(stations)} stations, {len(mesures)} mesures")
